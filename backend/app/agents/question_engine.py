import json
import logging
import re
from typing import Optional, Dict, Any, List, Set
from app.core.llm import call_nvidia_json, get_nvidia_api_key
from app.schemas.advisor import AdvisorQuestion, AdvisorOption, AdvisorAnswerResponse
from app.prompts.advisor_prompts import (
    QUESTION_ENGINE_SYSTEM_PROMPT,
    QUESTION_ENGINE_USER_PROMPT_TEMPLATE,
)

logger = logging.getLogger(__name__)


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")[:32] or "activity"


class QuestionEngine:
    """
    Adaptive Question Engine for Urban Air Guardian.
    Uses NVIDIA AI with full conversation context and strict deduplication,
    enforcing at most 2 AI-generated follow-up questions per session.
    """

    async def evaluate_next_step(
        self,
        answers: Dict[str, Any],
        followup_count: int = 0,
        environmental_context: Optional[Dict[str, Any]] = None,
        asked_question_ids: Optional[List[str]] = None,
        skipped_question_ids: Optional[List[str]] = None,
        asked_question_keys: Optional[List[str]] = None,
        custom_entries: Optional[List[Dict[str, Any]]] = None,
        planning_constraints: Optional[List[Dict[str, Any]]] = None,
        profile: Optional[Dict[str, Any]] = None,
    ) -> AdvisorAnswerResponse:
        # Enforce strict maximum of 2 AI follow-ups
        if followup_count >= 2:
            return AdvisorAnswerResponse(
                status="ready_for_goals",
                question=None,
                followup_count=followup_count,
            )

        asked_ids = set(asked_question_ids or []) | set(answers.get("followup_answers", {}).keys())
        skipped_ids = set(skipped_question_ids or [])
        asked_keys = set(asked_question_keys or [])
        blocked_ids = asked_ids | skipped_ids

        merged_custom = custom_entries if custom_entries is not None else answers.get("custom_entries", [])
        merged_constraints = planning_constraints if planning_constraints is not None else answers.get("planning_constraints", [])
        merged_profile = profile if profile is not None else answers.get("profile", {})

        # Attempt AI generation if NVIDIA API key is configured
        if get_nvidia_api_key():
            ai_result = await self._generate_with_nvidia(
                answers=answers,
                followup_count=followup_count,
                environmental_context=environmental_context,
                blocked_ids=blocked_ids,
                skipped_ids=skipped_ids,
                asked_keys=asked_keys,
                custom_entries=merged_custom,
                planning_constraints=merged_constraints,
                profile=merged_profile,
            )
            if ai_result is not None:
                if ai_result.status == "next_question":
                    return ai_result
                # If AI says ready_for_goals, still check if a critical custom/core follow-up is missing
                fallback = self._generate_contextual_followup(
                    answers=answers,
                    followup_count=followup_count,
                    environmental_context=environmental_context,
                    blocked_ids=blocked_ids,
                    asked_keys=asked_keys,
                    custom_entries=merged_custom,
                )
                if fallback.status == "next_question":
                    return fallback
                return ai_result

        # Contextual deterministic fallback (offline, test mode, or NVIDIA failure)
        return self._generate_contextual_followup(
            answers=answers,
            followup_count=followup_count,
            environmental_context=environmental_context,
            blocked_ids=blocked_ids,
            asked_keys=asked_keys,
            custom_entries=merged_custom,
        )

    async def _generate_with_nvidia(
        self,
        answers: Dict[str, Any],
        followup_count: int,
        environmental_context: Optional[Dict[str, Any]],
        blocked_ids: Set[str],
        skipped_ids: Set[str],
        asked_keys: Set[str],
        custom_entries: List[Dict[str, Any]],
        planning_constraints: List[Dict[str, Any]],
        profile: Dict[str, Any],
    ) -> Optional[AdvisorAnswerResponse]:
        """Calls NVIDIA NIM API with complete context and validates against duplicates."""
        prompt = QUESTION_ENGINE_USER_PROMPT_TEMPLATE.format(
            activities_json=json.dumps(answers.get("activities", []), indent=2),
            custom_entries_json=json.dumps(custom_entries, indent=2),
            constraints_json=json.dumps(planning_constraints, indent=2),
            activity_details_json=json.dumps(answers.get("activity_details", {}), indent=2),
            answers_json=json.dumps(answers.get("followup_answers", answers), indent=2),
            profile_json=json.dumps(profile, indent=2),
            asked_ids_json=json.dumps(sorted(blocked_ids)),
            skipped_ids_json=json.dumps(sorted(skipped_ids)),
            asked_keys_json=json.dumps(sorted(asked_keys)),
            followup_count=followup_count,
            remaining_followups=max(0, 2 - followup_count),
            next_num=followup_count + 1,
            env_context_json=json.dumps(environmental_context or {}, indent=2),
        )

        for attempt in range(2):
            try:
                parsed = await call_nvidia_json(
                    system_prompt=QUESTION_ENGINE_SYSTEM_PROMPT,
                    user_prompt=prompt,
                    temperature=0.2,
                )
                if not parsed:
                    continue

                if parsed.get("ready_for_goals"):
                    return AdvisorAnswerResponse(
                        status="ready_for_goals",
                        question=None,
                        followup_count=followup_count,
                    )

                q_data = parsed.get("question")
                if not q_data:
                    continue

                q_id = q_data.get("question_id") or f"q_followup_{followup_count + 1}"
                q_text = q_data.get("text", "").strip()
                text_slug = _slug(q_text) if q_text else ""
                sem_key = q_data.get("semantic_key") or text_slug or _slug(q_id)

                # Duplicate prevention: reject if question_id, semantic_key, or normalized text already asked/skipped
                if q_id in blocked_ids or sem_key in asked_keys or (text_slug and text_slug in asked_keys):
                    logger.info("[QuestionEngine] Rejected duplicate AI question (%s / %s)", q_id, sem_key)
                    continue

                validated_q = AdvisorQuestion(
                    question_id=q_id,
                    semantic_key=sem_key,
                    target_field=q_data.get("target_field"),
                    activity_id=q_data.get("activity_id"),
                    text=q_data.get("text", "").strip(),
                    type=q_data.get("type", "single"),
                    options=[AdvisorOption(**opt) for opt in q_data.get("options", [])],
                    allow_skip=q_data.get("allow_skip", True),
                    source="ai",
                )

                return AdvisorAnswerResponse(
                    status="next_question",
                    question=validated_q,
                    followup_count=followup_count + 1,
                )

            except Exception as inner_err:
                logger.warning("NVIDIA question engine attempt %d error: %s", attempt + 1, inner_err)

        return None

    def _generate_contextual_followup(
        self,
        answers: Dict[str, Any],
        followup_count: int,
        environmental_context: Optional[Dict[str, Any]] = None,
        blocked_ids: Optional[Set[str]] = None,
        asked_keys: Optional[Set[str]] = None,
        custom_entries: Optional[List[Dict[str, Any]]] = None,
    ) -> AdvisorAnswerResponse:
        """
        Deterministic, validated rule-based engine providing high-utility follow-ups
        for both predefined and custom activities while preventing duplicates.
        """
        activities = [a.lower() for a in answers.get("activities", [])]
        details = answers.get("activity_details", {})
        equipment = [e.lower() for e in answers.get("equipment", [])]
        household = [h.lower() for h in answers.get("household", [])]
        blocked = blocked_ids if blocked_ids is not None else set(answers.get("followup_answers", {}).keys())
        keys_used = asked_keys if asked_keys is not None else set()
        entries = custom_entries or []

        def _can_ask(qid: str, skey: str) -> bool:
            return qid not in blocked and skey not in keys_used

        # Custom Entry Check A: "cycle before college" with unknown college start time
        for entry in entries:
            orig = str(entry.get("original_text", "")).lower()
            parsed = entry.get("parsed", {}) or {}
            missing = parsed.get("missing_fields", []) or []
            if ("before college" in orig or "college_start_time" in missing) and not any(
                "college" in k.lower() for k in details.keys()
            ):
                if _can_ask("q_followup_college_start", "college_start_time"):
                    return AdvisorAnswerResponse(
                        status="next_question",
                        question=AdvisorQuestion(
                            question_id="q_followup_college_start",
                            semantic_key="college_start_time",
                            target_field="college_start_time",
                            activity_id=entry.get("entry_id"),
                            text="When does college start?",
                            type="single",
                            options=[
                                AdvisorOption(id="08:00", label="8:00 AM", icon="clock"),
                                AdvisorOption(id="09:00", label="9:00 AM", icon="clock"),
                                AdvisorOption(id="10:00", label="10:00 AM", icon="clock"),
                                AdvisorOption(id="not_sure", label="Not sure", icon="help-circle"),
                            ],
                            allow_skip=True,
                            source="ai",
                        ),
                        followup_count=followup_count + 1,
                    )

            # Custom Entry Check B: Fixed travel / hospital appointment missing commute duration
            if parsed.get("involves_travel") and "commute_duration" in missing:
                if _can_ask("q_followup_commute_duration", "commute_duration"):
                    return AdvisorAnswerResponse(
                        status="next_question",
                        question=AdvisorQuestion(
                            question_id="q_followup_commute_duration",
                            semantic_key="commute_duration",
                            target_field="commute_duration_minutes",
                            activity_id=entry.get("entry_id"),
                            text="How long is your journey?",
                            type="single",
                            options=[
                                AdvisorOption(id="15", label="15 min", icon="clock"),
                                AdvisorOption(id="30", label="30 min", icon="clock"),
                                AdvisorOption(id="45", label="45 min", icon="clock"),
                                AdvisorOption(id="60", label="1 hour+", icon="clock"),
                            ],
                            allow_skip=True,
                            source="ai",
                        ),
                        followup_count=followup_count + 1,
                    )

            # Custom Entry Check C: Custom activity missing duration (only if not already set in activity_details)
            entry_desc = (parsed.get("description") or entry.get("raw_text") or "this activity").strip()
            has_detail_duration = any(
                isinstance(det, dict) and (det.get("duration_minutes") or det.get("duration"))
                for act, det in details.items()
                if entry_desc.lower() in act.lower() or act.lower() in entry_desc.lower()
            )
            if (
                parsed.get("entry_type") == "activity"
                and parsed.get("explicit_duration_minutes") is None
                and not has_detail_duration
                and "duration" in missing
            ):
                skey = f"{_slug(entry_desc)}_duration"
                qid = f"q_followup_{skey}"
                if _can_ask(qid, skey):
                    short_name = entry_desc[:28]
                    return AdvisorAnswerResponse(
                        status="next_question",
                        question=AdvisorQuestion(
                            question_id=qid,
                            semantic_key=skey,
                            target_field="duration_minutes",
                            activity_id=short_name,
                            text=f"How long for {short_name}?",
                            type="single",
                            options=[
                                AdvisorOption(id="15", label="15 min", icon="clock"),
                                AdvisorOption(id="30", label="30 min", icon="clock"),
                                AdvisorOption(id="45", label="45 min", icon="clock"),
                                AdvisorOption(id="60", label="60 min", icon="clock"),
                            ],
                            allow_skip=True,
                            source="ai",
                        ),
                        followup_count=followup_count + 1,
                    )

        # Check Q1: Outdoor Exercise -> Indoor Workout Alternative
        outdoor_exercise_act = next(
            (act for act in context.get("selected_activities", []) if any(k in act.lower() for k in ["walk", "run", "cycling", "outdoor sports"])),
            None,
        )
        if outdoor_exercise_act and _can_ask("q_followup_indoor_workout", "indoor_workout_acceptance"):
            return AdvisorAnswerResponse(
                status="next_question",
                question=AdvisorQuestion(
                    question_id="q_followup_indoor_workout",
                    semantic_key="indoor_workout_acceptance",
                    target_field="indoor_alternative",
                    activity_id=outdoor_exercise_act,
                    text=f"Indoor backup okay for {outdoor_exercise_act}?",
                    type="single",
                    options=[
                        AdvisorOption(id="yes", label="Yes", icon="check"),
                        AdvisorOption(id="no", label="No", icon="x"),
                        AdvisorOption(id="maybe", label="Maybe", icon="help-circle"),
                    ],
                    allow_skip=True,
                    source="ai",
                ),
                followup_count=followup_count + 1,
            )

        # Check Q1b: Gardening / Outdoor Hobby -> Mask or timing flexibility
        gardening_act = next(
            (act for act in context.get("selected_activities", []) if "garden" in act.lower() or "park" in act.lower()),
            None,
        )
        if gardening_act and _can_ask("q_followup_outdoor_hobby_aqi", "outdoor_hobby_aqi_flex"):
            return AdvisorAnswerResponse(
                status="next_question",
                question=AdvisorQuestion(
                    question_id="q_followup_outdoor_hobby_aqi",
                    semantic_key="outdoor_hobby_aqi_flex",
                    target_field="outdoor_hobby_flex",
                    activity_id=gardening_act,
                    text=f"Shift {gardening_act} if AQI rises?",
                    type="single",
                    options=[
                        AdvisorOption(id="shift_time", label="Shift time", icon="clock"),
                        AdvisorOption(id="wear_mask", label="Wear mask", icon="shield"),
                        AdvisorOption(id="keep_same", label="Keep same", icon="check"),
                    ],
                    allow_skip=True,
                    source="ai",
                ),
                followup_count=followup_count + 1,
            )

        # Check Q2: Cooking without declared exhaust -> Kitchen exhaust usage
        has_cooking = any("cook" in act for act in activities)
        has_exhaust_declared = any("exhaust" in eq or "chimney" in eq for eq in equipment)
        if has_cooking and not has_exhaust_declared and _can_ask("q_followup_cooking_exhaust", "cooking_exhaust_usage"):
            return AdvisorAnswerResponse(
                status="next_question",
                question=AdvisorQuestion(
                    question_id="q_followup_cooking_exhaust",
                    semantic_key="cooking_exhaust_usage",
                    target_field="cooking_exhaust",
                    activity_id="Cooking",
                    text="Use exhaust while cooking?",
                    type="single",
                    options=[
                        AdvisorOption(id="yes", label="Yes", icon="check"),
                        AdvisorOption(id="no", label="No", icon="x"),
                        AdvisorOption(id="no_exhaust", label="No exhaust", icon="alert-circle"),
                    ],
                    allow_skip=True,
                    source="ai",
                ),
                followup_count=followup_count + 1,
            )

        # Check Q3: Fixed Commute -> Mask precaution
        is_fixed_commute = False
        for act, det in details.items():
            act_l = act.lower()
            if any(commute in act_l for commute in ["office", "school / college", "errands", "hospital / clinic", "groceries"]):
                if isinstance(det, dict) and (not det.get("is_flexible", True) or det.get("flexibility") == "Fixed" or det.get("can_move") == "Fixed"):
                    is_fixed_commute = True
                    break
        if not is_fixed_commute:
            if any(commute in act for act in activities for commute in ["office", "school"]):
                is_fixed_commute = True

        if is_fixed_commute and _can_ask("q_followup_commute_mask", "commute_mask"):
            return AdvisorAnswerResponse(
                status="next_question",
                question=AdvisorQuestion(
                    question_id="q_followup_commute_mask",
                    semantic_key="commute_mask",
                    target_field="commute_mask",
                    text="Mask for the commute?",
                    type="single",
                    options=[
                        AdvisorOption(id="have_one", label="Have one", icon="shield"),
                        AdvisorOption(id="need_one", label="Need one", icon="shopping-bag"),
                        AdvisorOption(id="no", label="No", icon="x"),
                    ],
                    allow_skip=True,
                    source="ai",
                ),
                followup_count=followup_count + 1,
            )

        # Check Q4: Young kids or park activities -> Indoor play options
        has_young_kids = any("kids" in h or "baby" in h for h in household) or any("park" in act for act in activities)
        if has_young_kids and _can_ask("q_followup_indoor_play", "indoor_play_area"):
            return AdvisorAnswerResponse(
                status="next_question",
                question=AdvisorQuestion(
                    question_id="q_followup_indoor_play",
                    semantic_key="indoor_play_area",
                    target_field="indoor_play_area",
                    text="Indoor play area available?",
                    type="single",
                    options=[
                        AdvisorOption(id="yes", label="Yes", icon="check"),
                        AdvisorOption(id="no", label="No", icon="x"),
                        AdvisorOption(id="limited", label="Limited space", icon="home"),
                    ],
                    allow_skip=True,
                    source="ai",
                ),
                followup_count=followup_count + 1,
            )

        # Check Q5: Sensitive household members without purifier
        has_sensitive = any("breathing" in h or "asthma" in h or "older" in h for h in household)
        has_purifier = any("purifier" in eq for eq in equipment)
        if has_sensitive and not has_purifier and _can_ask("q_followup_purifier_bedroom", "purifier_bedroom"):
            return AdvisorAnswerResponse(
                status="next_question",
                question=AdvisorQuestion(
                    question_id="q_followup_purifier_bedroom",
                    semantic_key="purifier_bedroom",
                    target_field="purifier_bedroom",
                    text="Air purifier in bedroom?",
                    type="single",
                    options=[
                        AdvisorOption(id="yes", label="Yes", icon="check"),
                        AdvisorOption(id="no", label="No", icon="x"),
                        AdvisorOption(id="not_yet", label="Planning to buy", icon="clock"),
                    ],
                    allow_skip=True,
                    source="ai",
                ),
                followup_count=followup_count + 1,
            )

        # No further targeted follow-ups needed -> finish early
        return AdvisorAnswerResponse(
            status="ready_for_goals",
            question=None,
            followup_count=followup_count,
        )


question_engine = QuestionEngine()
