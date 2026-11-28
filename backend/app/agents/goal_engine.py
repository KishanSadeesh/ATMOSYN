import json
import logging
from typing import Optional, Dict, Any, List, Tuple
from app.core.llm import call_nvidia_json, get_nvidia_api_key
from app.schemas.advisor import (
    GoalItem,
    GoalGenerateRequest,
    GoalGenerateResponse,
    _time_to_minutes
)
from app.prompts.goal_prompts import (
    GOAL_ENGINE_SYSTEM_PROMPT,
    GOAL_ENGINE_USER_PROMPT_TEMPLATE
)
from app.services.scheduler import (
    compute_interval_duration,
    find_best_outdoor_slot,
    find_flexible_slot,
    format_hhmm,
    parse_hhmm,
)

logger = logging.getLogger(__name__)

class GoalEngine:
    """
    Synthesizes 3 to 7 indoor-first, non-overlapping personalized daily goals
    using Gemini with structured JSON, retry handling, and a deterministic fallback.
    """

    def _collect_user_activities(self, req: GoalGenerateRequest) -> Tuple[List[str], Dict[str, Dict[str, Any]]]:
        """Collect deduplicated user-selected and custom activities preserving order."""
        raw_activities = list(req.prioritized_activities or req.answers.get("activities", []) or [])
        custom_map: Dict[str, Dict[str, Any]] = {}
        for entry in (req.custom_entries or req.answers.get("custom_entries", []) or []):
            if not isinstance(entry, dict):
                continue
            parsed = entry.get("parsed") or {}
            if parsed.get("entry_type") == "constraint":
                continue
            orig = str(entry.get("original_text", "")).strip()
            if orig:
                custom_map[orig.lower()] = entry
                if not req.prioritized_activities and orig not in raw_activities:
                    raw_activities.append(orig)

        seen = set()
        unique: List[str] = []
        for a in raw_activities:
            key = str(a).strip().lower()
            if key and key not in seen:
                seen.add(key)
                unique.append(str(a).strip())
        return unique, custom_map

    async def generate_goals(self, req: GoalGenerateRequest) -> GoalGenerateResponse:
        is_hourly_avail = bool(req.hourly_aqi and len(req.hourly_aqi) > 0)
        unique_activities, custom_map = self._collect_user_activities(req)
        avail_count = len(unique_activities)

        if req.target_goal_count is not None:
            if avail_count < req.target_goal_count and not req.allow_fewer_goals:
                return GoalGenerateResponse(
                    status="insufficient_activities",
                    goals=[],
                    target_goal_count=req.target_goal_count,
                    available_activity_count=avail_count,
                    message=f"You requested {req.target_goal_count} goals, but provided {avail_count} activities. Add more activities or generate {avail_count} goals.",
                    is_hourly_available=is_hourly_avail,
                )
            if avail_count > req.target_goal_count and not req.prioritized_activities:
                return GoalGenerateResponse(
                    status="needs_prioritization",
                    goals=[],
                    target_goal_count=req.target_goal_count,
                    available_activity_count=avail_count,
                    message=f"You selected {avail_count} activities for {req.target_goal_count} goals. Please choose your top {req.target_goal_count}.",
                    is_hourly_available=is_hourly_avail,
                )

        effective_target = (
            min(req.target_goal_count, avail_count)
            if req.target_goal_count is not None
            else avail_count
        )

        # Attempt NVIDIA AI generation if API key is present and user has activities
        if get_nvidia_api_key() and effective_target > 0:
            ai_response = await self._generate_with_nvidia(req, is_hourly_avail, effective_target, unique_activities)
            if ai_response is not None:
                return ai_response

        # Contextual deterministic goal generator
        return self._generate_contextual_goals(req, is_hourly_avail, effective_target, unique_activities, custom_map)

    async def _generate_with_nvidia(
        self,
        req: GoalGenerateRequest,
        is_hourly_avail: bool,
        target_count: int,
        unique_activities: List[str],
    ) -> Optional[GoalGenerateResponse]:
        system_prompt = GOAL_ENGINE_SYSTEM_PROMPT.format(target_count=target_count)
        prompt = GOAL_ENGINE_USER_PROMPT_TEMPLATE.format(
            answers_json=json.dumps(req.answers, indent=2),
            target_count=target_count,
            custom_entries_json=json.dumps(req.custom_entries or [], indent=2),
            constraints_json=json.dumps(req.planning_constraints or [], indent=2),
            current_aqi_json=json.dumps(req.current_aqi or {}, indent=2),
            hourly_aqi_json=json.dumps(req.hourly_aqi or [], indent=2),
            current_weather_json=json.dumps(req.current_weather or {}, indent=2),
            hourly_weather_json=json.dumps(req.hourly_weather or [], indent=2),
            is_winter=req.is_winter,
            past_history_json=json.dumps(req.past_goal_history or [], indent=2)
        )

        for attempt in range(2):
            try:
                parsed = await call_nvidia_json(
                    system_prompt=system_prompt,
                    user_prompt=prompt,
                    temperature=0.2,
                )
                if not parsed:
                    continue

                goals_raw = parsed.get("goals", [])
                if not goals_raw or not isinstance(goals_raw, list):
                    continue

                # Clean and clamp word counts on raw goals before validation
                cleaned_goals = []
                for idx, g in enumerate(goals_raw[:target_count]):
                    title_words = g.get("title", "Goal").strip().split()
                    clean_title = " ".join(title_words[:6])

                    reason_words = g.get("reason", "Keep air exposure minimal.").strip().split()
                    clean_reason = " ".join(reason_words[:12])

                    clean_tips = []
                    for tip in g.get("tips", [])[:2]:
                        tip_words = str(tip).strip().split()
                        clean_tips.append(" ".join(tip_words[:8]))

                    start_time = g.get("start_time", "08:00")
                    if "am" in start_time.lower() or "pm" in start_time.lower():
                        start_time = "08:00"
                    elif ":" not in start_time:
                        start_time = "08:00"

                    duration = int(g.get("duration_minutes", 30))
                    sched_type = g.get("schedule_type") if g.get("schedule_type") in ("fixed", "flexible") else "flexible"
                    duration = max(5, min(1440 if sched_type == "fixed" else 360, duration))

                    place_type = g.get("place_type", "indoor")
                    if place_type not in ["indoor", "outdoor_essential", "outdoor_best_hour"]:
                        place_type = "indoor"

                    cleaned_goals.append(GoalItem(
                        goal_id=f"goal_{idx+1:03d}",
                        title=clean_title,
                        start_time=start_time,
                        end_time=g.get("end_time"),
                        duration_minutes=duration,
                        schedule_type=sched_type,
                        schedule_basis=g.get("schedule_basis"),
                        place_type=place_type,
                        linked_activity=g.get("linked_activity", unique_activities[idx] if idx < len(unique_activities) else "Daily routine"),
                        reason=clean_reason,
                        tips=clean_tips,
                        priority=g.get("priority", "medium").lower() if g.get("priority", "medium").lower() in ["high", "medium", "low"] else "medium"
                    ))

                if len(cleaned_goals) != target_count:
                    continue

                # Enforce product guardrails on AI output:
                # 1) Normalize linked_activity casing against user's selected/custom activities
                act_lookup = {a.lower(): a for a in unique_activities}
                for g in cleaned_goals:
                    matched = act_lookup.get(g.linked_activity.lower())
                    if matched:
                        g.linked_activity = matched

                # 2) If no Low AQI hour exists, flexible outdoor_best_hour must become indoor
                has_low_hour = any(
                    (h.get("band") == "Low" or (h.get("aqi") is not None and h.get("aqi", 999) <= 100))
                    for h in (req.hourly_aqi or [])
                )
                curr_band = (req.current_aqi or {}).get("band", "Moderate")
                if not has_low_hour and curr_band != "Low":
                    for g in cleaned_goals:
                        if g.place_type == "outdoor_best_hour":
                            g.place_type = "indoor"

                # 3) If hourly data is missing, explicitly state it without inventing times
                if not is_hourly_avail and cleaned_goals:
                    if not any("unavailable" in g.reason.lower() for g in cleaned_goals):
                        cleaned_goals[0].reason = "Hourly forecast unavailable; using current air reading."

                # Ensure chronological ordering and no overlaps
                sorted_goals = self._resolve_schedule_overlaps(cleaned_goals)

                return GoalGenerateResponse(
                    status="ok",
                    goals=sorted_goals,
                    target_goal_count=req.target_goal_count or target_count,
                    available_activity_count=len(unique_activities),
                    is_hourly_available=is_hourly_avail
                )

            except Exception as inner_err:
                logger.warning(f"NVIDIA goal generation attempt {attempt + 1} error: {inner_err}")

        return None

    def _generate_contextual_goals(
        self,
        req: GoalGenerateRequest,
        is_hourly_avail: bool,
        effective_target: int = 3,
        unique_activities: Optional[List[str]] = None,
        custom_map: Optional[Dict[str, Dict[str, Any]]] = None,
    ) -> GoalGenerateResponse:
        """
        Deterministic, rule-based synthesizer strictly obeying user-defined goal count,
        indoor-first, AQI band, time ordering, and non-overlapping rules without filler goals.
        """
        answers = req.answers
        activities = list(unique_activities or answers.get("activities", []))
        if not activities:
            return GoalGenerateResponse(
                status="insufficient_activities",
                goals=[],
                target_goal_count=req.target_goal_count,
                available_activity_count=0,
                message="Please select or add at least one activity to build your daily plan.",
                is_hourly_available=is_hourly_avail,
            )
        custom_lookup = custom_map or {}

        details = answers.get("activity_details", {})
        equipment = [e.lower() for e in answers.get("equipment", [])]
        household = [h.lower() for h in answers.get("household", [])]
        has_kids = any("kids" in h or "baby" in h for h in household)
        has_older_or_pregnant = any("older" in h or "pregnant" in h for h in household)
        has_sensitive = any("breathing" in h or "asthma" in h or "older" in h or "pregnant" in h for h in household) or has_kids
        has_purifier = any("purifier" in eq for eq in equipment)
        has_exhaust = any("exhaust" in eq or "chimney" in eq for eq in equipment)
        is_winter = bool(req.is_winter)

        current_aqi_val = 150
        if req.current_aqi and "aqi" in req.current_aqi:
            current_aqi_val = req.current_aqi.get("aqi", 150)

        # Determine AQI Band: Low (0-100), Moderate (101-200), High (201+)
        if current_aqi_val <= 100:
            aqi_band = "Low"
        elif current_aqi_val <= 200:
            aqi_band = "Moderate"
        else:
            aqi_band = "High"

        # Find cleanest hour if hourly AQI is available
        cleanest_hour = "14:00"
        lowest_aqi = 999
        if is_hourly_avail and req.hourly_aqi:
            for item in req.hourly_aqi:
                val = item.get("aqi", 999)
                if val < lowest_aqi:
                    lowest_aqi = val
                    time_raw = item.get("time", "")
                    if "T" in time_raw:
                        cleanest_hour = time_raw.split("T")[1][:5]

        # Build fixed commitment blocks (with commute buffers) so flexible goals never overlap them
        fixed_blocks: List[Tuple[int, int]] = []
        for act_name, det in details.items():
            if not isinstance(det, dict):
                continue
            is_fixed_det = det.get("schedule_type") == "fixed" or det.get("can_move") == "Fixed"
            s_time = det.get("start_time")
            e_time = det.get("end_time")
            commute_m = int(det.get("commute_duration_minutes") or 0)
            if is_fixed_det and s_time and e_time and not det.get("not_sure_timing"):
                try:
                    s_m = parse_hhmm(s_time)
                    dur_m = compute_interval_duration(s_time, e_time)
                    fixed_blocks.append((max(0, s_m - commute_m), s_m + dur_m + commute_m))
                except ValueError:
                    pass

        goals: List[GoalItem] = []
        goal_counter = 1

        # 1. Map user-selected / custom activities to goals (strictly up to effective_target, no filler)
        for act in activities[:max(1, effective_target)]:
            act_lower = act.lower()
            custom_entry = custom_lookup.get(act_lower)
            custom_parsed = (custom_entry or {}).get("parsed") or {}
            detail = details.get(act, {}) if isinstance(details.get(act), dict) else {}

            duration_mins = int(
                detail.get("duration_minutes")
                or custom_parsed.get("explicit_duration_minutes")
                or 0
            )
            if duration_mins <= 0:
                if detail.get("start_time") and detail.get("end_time"):
                    try:
                        duration_mins = compute_interval_duration(detail["start_time"], detail["end_time"])
                    except ValueError:
                        duration_mins = 30
                elif custom_parsed.get("explicit_start_time") and custom_parsed.get("explicit_end_time"):
                    try:
                        duration_mins = compute_interval_duration(
                            custom_parsed["explicit_start_time"], custom_parsed["explicit_end_time"]
                        )
                    except ValueError:
                        duration_mins = 30
                else:
                    duration_str = detail.get("duration", "30–60 min")
                    duration_mins = self._parse_duration(duration_str)

            is_fixed_custom = custom_parsed.get("schedule_type") == "fixed"
            can_move = (
                detail.get("schedule_type") != "fixed"
                and detail.get("can_move", "Flexible") != "Fixed"
                and not is_fixed_custom
            )
            commute_mins = int(detail.get("commute_duration_minutes") or 0)
            indoor_alt_ok = bool(
                detail.get("indoor_alternative_accepted")
                or answers.get("followup_answers", {}).get("q_followup_indoor_workout") == "yes"
                or aqi_band in ("Moderate", "High")
            )

            # Check if essential commute / fixed trip
            is_essential = (
                not can_move
                or bool(custom_parsed.get("involves_travel"))
                or any(commute in act_lower for commute in ["office", "school", "college", "hospital", "clinic", "groceries", "errands"])
            )
            is_outdoor = (
                custom_parsed.get("environment") == "outdoor"
                or any(out in act_lower for out in ["run", "walk", "cycling", "cycle", "sports", "park", "gardening"])
            )

            if is_essential:
                # Essential / fixed commitment: NEVER CANCEL or shorten. Preserve real start & end times.
                fixed_start = detail.get("start_time") or custom_parsed.get("explicit_start_time") or "08:30"
                fixed_end = detail.get("end_time") or custom_parsed.get("explicit_end_time")
                if fixed_start and fixed_end and not detail.get("not_sure_timing"):
                    try:
                        duration_mins = compute_interval_duration(fixed_start, fixed_end)
                    except ValueError:
                        pass
                else:
                    fixed_end = format_hhmm(parse_hhmm(fixed_start) + duration_mins)

                if is_winter:
                    reason_text = f"Winter air is {aqi_band}. Take shortest route." if not has_sensitive else f"Winter {aqi_band} air; extra care for family."
                    tips_list = ["Shortest route, fewer stops.", "Wear N95/FFP2 mask if available."]
                else:
                    reason_text = f"Essential trip. Air is {aqi_band} outside."
                    tips_list = ["Wear an N95 mask.", "Keep vehicle windows closed."]
                goals.append(GoalItem(
                    goal_id=f"g_{goal_counter:03d}",
                    title=f"Commute to {act[:15]}",  # <= 6 words
                    start_time=fixed_start,
                    end_time=fixed_end,
                    duration_minutes=duration_mins,
                    schedule_type="fixed",
                    schedule_basis="user_fixed",
                    commute_duration_minutes=commute_mins,
                    place_type="outdoor_essential",
                    linked_activity=act,
                    reason=reason_text,  # <= 12 words
                    tips=tips_list,
                    priority="high"
                ))
            elif is_outdoor:
                pref_win = detail.get("preferred_window") or {"start": "06:00", "end": "20:00"}
                slot_res = find_best_outdoor_slot(
                    preferred_start=pref_win.get("start", "06:00"),
                    preferred_end=pref_win.get("end", "20:00"),
                    duration_minutes=duration_mins,
                    hourly_aqi=req.hourly_aqi,
                    fixed_blocks=fixed_blocks,
                    indoor_alternative_accepted=indoor_alt_ok,
                )
                if slot_res.place_type == "outdoor_best_hour" and slot_res.start_time:
                    goals.append(GoalItem(
                        goal_id=f"g_{goal_counter:03d}",
                        title=f"{act[:18]} outdoors",
                        start_time=slot_res.start_time,
                        end_time=slot_res.end_time,
                        duration_minutes=duration_mins,
                        schedule_type="flexible",
                        schedule_basis=slot_res.schedule_basis,
                        place_type="outdoor_best_hour",
                        linked_activity=act,
                        reason="Lowest forecast AQI window available.",
                        tips=["Check conditions before leaving."],
                        priority="medium"
                    ))
                else:
                    # Moderate/High or indoor alternative
                    chosen_start = slot_res.start_time
                    if not chosen_start:
                        flex_slot = find_flexible_slot(
                            pref_win.get("start", "07:00"),
                            pref_win.get("end", "21:00"),
                            duration_mins,
                            fixed_blocks,
                        )
                        chosen_start = flex_slot[0] if flex_slot else "07:30"
                    if is_winter:
                        title_text = f"Warm indoor {act[:14]} session"
                        reason_text = (
                            f"Winter {aqi_band} air; gentler indoor pace for family."
                            if has_sensitive
                            else f"Winter air is {aqi_band}; move indoors."
                        )
                        tips_list = ["Keep windows closed.", "Warm up gently indoors."]
                    else:
                        title_text = f"Indoor {act[:18]} workout"
                        reason_text = f"Outdoor air is {aqi_band}. Stay indoors."
                        tips_list = ["Keep windows closed.", "Breathe comfortably."]
                    goals.append(GoalItem(
                        goal_id=f"g_{goal_counter:03d}",
                        title=title_text,
                        start_time=chosen_start,
                        duration_minutes=duration_mins,
                        schedule_type="flexible",
                        schedule_basis=slot_res.schedule_basis,
                        place_type="indoor",
                        linked_activity=act,
                        reason=reason_text,
                        tips=tips_list,
                        priority="high"
                    ))
            elif "cook" in act_lower:
                cook_tips = ["Use exhaust fan or chimney.", "No indoor burning or incense."]
                if is_winter and has_purifier:
                    cook_tips = ["Run exhaust and air purifier.", "Keep kitchen door closed."]
                goals.append(GoalItem(
                    goal_id=f"g_{goal_counter:03d}",
                    title="Healthy home cooking",
                    start_time="19:00",
                    duration_minutes=duration_mins,
                    place_type="indoor",
                    linked_activity=act,
                    reason="Vent cooking fumes and avoid indoor smoke buildup.",
                    tips=cook_tips,
                    priority="medium"
                ))
            elif "clean" in act_lower:
                clean_tips = ["Wet-mop instead of dry sweeping.", "Run purifier if available."] if is_winter else ["Use damp microfiber cloth."]
                goals.append(GoalItem(
                    goal_id=f"g_{goal_counter:03d}",
                    title="Wet-mop and damp wipe",
                    start_time="11:00",
                    duration_minutes=duration_mins,
                    place_type="indoor",
                    linked_activity=act,
                    reason="Wet cleaning traps indoor dust without stirring particles.",
                    tips=clean_tips,
                    priority="low"
                ))
            elif has_kids and "park" in act_lower:
                goals.append(GoalItem(
                    goal_id=f"g_{goal_counter:03d}",
                    title="Warm indoor play for kids" if is_winter else "Indoor active games for kids",
                    start_time="16:30",
                    duration_minutes=duration_mins,
                    place_type="indoor",
                    linked_activity=act,
                    reason=f"Outdoor air is {aqi_band}; gentler indoor play.",
                    tips=["Keep room warm and comfortable." if is_winter else "Keep room ventilated."],
                    priority="high"
                ))
            else:
                # General Indoor activity (WFH, study, rest)
                goals.append(GoalItem(
                    goal_id=f"g_{goal_counter:03d}",
                    title=f"Focused indoor {act[:15]}",
                    start_time="10:00",
                    duration_minutes=duration_mins,
                    place_type="indoor",
                    linked_activity=act,
                    reason="Indoor pace supports comfort for sensitive members." if (is_winter and has_sensitive) else "Indoor environment protects respiratory comfort today.",
                    tips=["Wear warm layers; avoid charcoal." if is_winter else "Take regular posture breaks."],
                    priority="medium"
                ))
            goal_counter += 1

        # Enforce chronological ordering and strictly no overlapping intervals (no filler padding)
        scheduled_goals = self._resolve_schedule_overlaps(goals[:max(1, effective_target)])

        return GoalGenerateResponse(
            status="ok",
            goals=scheduled_goals,
            target_goal_count=req.target_goal_count or effective_target,
            available_activity_count=len(activities),
            is_hourly_available=is_hourly_avail
        )

    def _parse_duration(self, duration_str: str) -> int:
        d_lower = duration_str.lower()
        if "<15" in d_lower or "under 15" in d_lower:
            return 15
        elif "15–30" in d_lower or "15-30" in d_lower:
            return 30
        elif "30–60" in d_lower or "30-60" in d_lower:
            return 45
        elif "1–2" in d_lower or "1-2" in d_lower:
            return 60
        elif "2" in d_lower:
            return 90
        return 30

    def _resolve_schedule_overlaps(self, raw_goals: List[GoalItem]) -> List[GoalItem]:
        """
        Sorts goals by start time and places flexible goals around fixed commitments
        so that no two goals ever overlap. Guarantees strictly non-overlapping
        chronological schedules while keeping fixed commitments anchored.
        """
        if not raw_goals:
            return []

        def safe_time(g: GoalItem) -> int:
            try:
                return _time_to_minutes(g.start_time)
            except Exception:
                return 420  # 07:00

        fixed_items: List[Tuple[int, int, GoalItem]] = []
        flex_items: List[Tuple[int, int, GoalItem]] = []

        for g in sorted(raw_goals, key=safe_time):
            is_fixed = g.schedule_type == "fixed" or g.place_type == "outdoor_essential"
            duration = max(10, min(1440 if is_fixed else 360, g.duration_minutes))
            target_min = safe_time(g)
            if is_fixed:
                fixed_items.append((target_min, duration, g))
            else:
                flex_items.append((target_min, duration, g))

        # 1. Anchor fixed goals first, resolving any overlap among fixed goals themselves
        placed: List[Tuple[int, int, GoalItem]] = []
        fixed_intervals: List[Tuple[int, int]] = []
        last_fixed_end = -10
        for target_min, duration, g in fixed_items:
            start_min = max(target_min, last_fixed_end + 10) if fixed_intervals and target_min < last_fixed_end else target_min
            end_min = start_min + duration
            fixed_intervals.append((start_min, end_min))
            placed.append((start_min, duration, g))
            last_fixed_end = end_min

        # 2. Place each flexible goal in the earliest slot >= target_min that doesn't collide
        #    with previously placed goals (both fixed and flexible).
        occupied: List[Tuple[int, int]] = list(fixed_intervals)
        occupied.sort(key=lambda iv: iv[0])

        flex_cursor = -10
        for target_min, duration, g in flex_items:
            candidate = max(target_min, flex_cursor + 10)
            while True:
                cand_end = candidate + duration
                conflict = None
                for occ_start, occ_end in occupied:
                    # Overlap if [candidate, cand_end) intersects [occ_start - 5, occ_end + 10)
                    if candidate < occ_end + 10 and cand_end > occ_start:
                        conflict = (occ_start, occ_end)
                        break
                if conflict is None:
                    break
                candidate = conflict[1] + 10

            occupied.append((candidate, candidate + duration))
            occupied.sort(key=lambda iv: iv[0])
            placed.append((candidate, duration, g))
            flex_cursor = candidate + duration

        # 3. Sort all placed goals chronologically and format output
        placed.sort(key=lambda item: item[0])
        resolved: List[GoalItem] = []
        for idx, (start_min, duration, g) in enumerate(placed):
            start_h = (start_min // 60) % 24
            start_m = start_min % 60
            new_time_str = f"{start_h:02d}:{start_m:02d}"

            resolved.append(GoalItem(
                goal_id=f"g_{idx+1:03d}",
                title=g.title,
                start_time=new_time_str,
                end_time=g.end_time,
                duration_minutes=duration,
                schedule_type=g.schedule_type,
                schedule_basis=g.schedule_basis,
                commute_duration_minutes=g.commute_duration_minutes,
                place_type=g.place_type,
                linked_activity=g.linked_activity,
                linked_activity_ids=g.linked_activity_ids,
                reason=g.reason,
                tips=g.tips[:2],
                priority=g.priority
            ))

        return resolved

goal_engine = GoalEngine()
