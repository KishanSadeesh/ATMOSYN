"""
Advisor session endpoints — Module 7: Auth & Persistence

Endpoints:
  GET  /api/advisor/session          — today's session state
  POST /api/advisor/start            — start or restart
  POST /api/advisor/answer           — save answer, return next question or ready_for_goals
  POST /api/advisor/goals/save       — save generated goals to session
  POST /api/advisor/goals/{id}/decision — Add or Skip a goal
  POST /api/advisor/goals/generate   — (existing) generate goals from AI
"""
import asyncio
import logging
from datetime import datetime, timezone, date
from fastapi import APIRouter, HTTPException, Depends
from typing import Dict, Any, Union

from app.core.auth import get_current_user_id
from app.services.firestore_service import firestore_service
from app.schemas.session import (
    AdvisorSessionResponse,
    StartSessionRequest,
    AnswerSaveRequest,
    GoalDecisionRequest,
    GoalsSaveRequest,
)
from app.schemas.advisor import (
    AdvisorAnswerRequest,
    AdvisorAnswerResponse,
    CustomEntryParseRequest,
    CustomEntryParseResponse,
    GoalGenerateRequest,
    GoalGenerateResponse,
)
from app.agents.custom_entry_parser import custom_entry_parser
from app.agents.question_engine import question_engine
from app.agents.goal_engine import goal_engine
from app.services.scheduler import find_flexible_slot, format_hhmm, parse_hhmm
from app.services.winter_service import compute_winter_mode

logger = logging.getLogger(__name__)
router = APIRouter()
_session_locks: Dict[str, asyncio.Lock] = {}


def _get_session_lock(uid: str, today: str) -> asyncio.Lock:
    key = f"{uid}_{today}"
    if key not in _session_locks:
        _session_locks[key] = asyncio.Lock()
    return _session_locks[key]


def _today() -> str:
    return date.today().isoformat()


def _generate_session_id() -> str:
    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase + string.digits, k=6))
    return f"session_{int(datetime.now(timezone.utc).timestamp())}_{suffix}"


# ─── GET /api/advisor/session ───

@router.get("/session", response_model=AdvisorSessionResponse)
async def get_session(uid: str = Depends(get_current_user_id)):
    """
    Get today's advisor session. Returns state for Continue / Start over UI.
    If no session exists or session is from a previous day, returns not_started.
    """
    today = _today()
    session = await firestore_service.get_advisor_session(uid, today)

    if not session:
        return AdvisorSessionResponse(
            userId=uid,
            date=today,
            state="not_started",
        )

    # Check expiration
    if session.get("date") != today:
        return AdvisorSessionResponse(
            userId=uid,
            date=today,
            state="expired",
        )

    return AdvisorSessionResponse(**session)


# ─── POST /api/advisor/start ───

@router.post("/start", response_model=AdvisorSessionResponse)
async def start_session(
    request: StartSessionRequest,
    uid: str = Depends(get_current_user_id),
):
    """
    Start a new session or restart (Start Over).
    Clears today's session. Old goals stay in history.
    """
    today = request.date or _today()

    # Check if there's an existing session to clear
    existing = await firestore_service.get_advisor_session(uid, today)
    if existing:
        # Delete goals from this session (but old day's goals stay in history)
        old_session_id = existing.get("sessionId", "")
        if old_session_id:
            await firestore_service.delete_goals_for_session(uid, today, old_session_id)
        await firestore_service.delete_advisor_session(uid, today)

    # Create fresh session
    session_id = _generate_session_id()
    session_data = {
        "sessionId": session_id,
        "userId": uid,
        "date": today,
        "state": "asking",
        "currentStep": "activities",
        "currentActivityIndex": 0,
        "currentGoalIndex": 0,
        "answers": {},
        "selectedActivities": [],
        "customEntries": [],
        "planningConstraints": [],
        "activityDetails": {},
        "followupCount": 0,
        "askedQuestionIds": [],
        "answeredQuestionIds": [],
        "skippedQuestionIds": [],
        "askedQuestionKeys": [],
        "currentQuestionId": None,
        "sessionVersion": 1,
        "processedAnswerEvents": {},
        "generatedQuestions": [],
        "generatedGoals": [],
        "goalDecisions": {},
        "aqiSnapshot": None,
        "weatherSnapshot": None,
        "updatedAt": datetime.now(timezone.utc).isoformat(),
    }
    saved = await firestore_service.save_advisor_session(uid, today, session_data)

    # Ensure user document exists
    user = await firestore_service.get_user(uid)
    if not user:
        await firestore_service.save_user(uid, {"userId": uid})

    return AdvisorSessionResponse(**saved)


def _enrich_winter_context(raw_ctx: Dict[str, Any] | None) -> Dict[str, Any]:
    env_ctx = dict(raw_ctx or {})
    if env_ctx.get("is_winter") is None:
        weather_ctx = env_ctx.get("current_weather") or {}
        aqi_ctx = env_ctx.get("current_aqi") or {}
        env_ctx["is_winter"] = compute_winter_mode(
            temperature_c=weather_ctx.get("temperature_c") if weather_ctx.get("temperature_c") is not None else weather_ctx.get("temperature"),
            aqi=aqi_ctx.get("aqi"),
            latitude=env_ctx.get("latitude"),
        )
    return env_ctx


# ─── POST /api/advisor/custom-entry/parse ───

@router.post("/custom-entry/parse", response_model=CustomEntryParseResponse)
async def parse_custom_entry(
    request: CustomEntryParseRequest,
    uid: str = Depends(get_current_user_id),
):
    """
    Parse a natural-language custom activity or planning constraint using NVIDIA AI.
    Preserves user intent and explicit timings without fabricating unknown values.
    """
    try:
        profile = await firestore_service.get_profile(uid)
        return await custom_entry_parser.parse(request, profile_context=profile)
    except Exception as e:
        logger.error("Custom entry parse failed: %s", e)
        raise HTTPException(
            status_code=500,
            detail=f"Custom entry parsing failed: {str(e)}",
        )


# ─── POST /api/advisor/answer ───

@router.post("/answer", response_model=AdvisorAnswerResponse)
async def handle_advisor_answer(
    request: Union[AnswerSaveRequest, AdvisorAnswerRequest],
    uid: str = Depends(get_current_user_id),
):
    """
    Save the current answer to the session (AnswerSaveRequest) or evaluate
    the next AI follow-up question directly (AdvisorAnswerRequest).
    """
    if isinstance(request, AdvisorAnswerRequest):
        today = _today()
        lock = _get_session_lock(uid, today)
        async with lock:
            session = await firestore_service.get_advisor_session(uid, today)
            if session and request.answer_event_id:
                cached_event = (session.get("processedAnswerEvents") or {}).get(request.answer_event_id)
                if cached_event:
                    return AdvisorAnswerResponse(**cached_event)

            env_ctx = _enrich_winter_context(request.environmental_context)
            session_asked = list(session.get("askedQuestionIds", [])) if session else []
            session_skipped = list(session.get("skippedQuestionIds", [])) if session else []
            session_keys = list(session.get("askedQuestionKeys", [])) if session else []

            merged_asked = list(dict.fromkeys([*request.asked_question_ids, *session_asked]))
            merged_skipped = list(dict.fromkeys([*request.skipped_question_ids, *session_skipped]))
            merged_keys = list(dict.fromkeys([*request.asked_question_keys, *session_keys]))

            ai_response = await question_engine.evaluate_next_step(
                answers=request.answers,
                followup_count=request.followup_count,
                environmental_context=env_ctx,
                asked_question_ids=merged_asked,
                skipped_question_ids=merged_skipped,
                asked_question_keys=merged_keys,
                custom_entries=request.custom_entries,
                planning_constraints=request.planning_constraints,
                profile=request.profile,
            )

            if session:
                if ai_response.status == "next_question" and ai_response.question:
                    q_dict = ai_response.question.model_dump()
                    gen_qs = list(session.get("generatedQuestions", []))
                    if not any(g.get("question_id") == q_dict["question_id"] for g in gen_qs):
                        gen_qs.append(q_dict)
                    session["generatedQuestions"] = gen_qs
                    session["followupCount"] = ai_response.followup_count
                    session["currentQuestionId"] = q_dict["question_id"]
                    if q_dict["question_id"] not in merged_asked:
                        merged_asked.append(q_dict["question_id"])
                    if q_dict.get("semantic_key") and q_dict["semantic_key"] not in merged_keys:
                        merged_keys.append(q_dict["semantic_key"])
                session["askedQuestionIds"] = merged_asked
                session["skippedQuestionIds"] = merged_skipped
                session["askedQuestionKeys"] = merged_keys
                session["sessionVersion"] = int(session.get("sessionVersion", 1)) + 1
                if request.answer_event_id:
                    events = dict(session.get("processedAnswerEvents") or {})
                    events[request.answer_event_id] = ai_response.model_dump()
                    session["processedAnswerEvents"] = events
                await firestore_service.save_advisor_session(uid, today, session)

            return ai_response

    today = _today()
    lock = _get_session_lock(uid, today)
    async with lock:
        session = await firestore_service.get_advisor_session(uid, today)

        if not session:
            raise HTTPException(status_code=404, detail="No active session. Call POST /api/advisor/start first.")

        if request.answer_event_id:
            cached_event = (session.get("processedAnswerEvents") or {}).get(request.answer_event_id)
            if cached_event:
                return AdvisorAnswerResponse(**cached_event)

        # Merge updates into session
        session["currentStep"] = request.currentStep
        session["currentActivityIndex"] = request.currentActivityIndex
        session["followupCount"] = request.followupCount

        if request.selectedActivities is not None:
            session["selectedActivities"] = request.selectedActivities
        if request.customEntries is not None:
            session["customEntries"] = request.customEntries
        if request.planningConstraints is not None:
            session["planningConstraints"] = request.planningConstraints
        if request.activityDetails is not None:
            session["activityDetails"] = request.activityDetails
        if request.questionAnswers is not None:
            session["answers"] = request.questionAnswers
        if request.askedQuestionIds is not None:
            session["askedQuestionIds"] = request.askedQuestionIds
        if request.answeredQuestionIds is not None:
            session["answeredQuestionIds"] = request.answeredQuestionIds
        elif request.questionAnswers is not None:
            skipped_set = set(session.get("skippedQuestionIds", []))
            session["answeredQuestionIds"] = [k for k in request.questionAnswers.keys() if k not in skipped_set]
        if request.skippedQuestionIds is not None:
            session["skippedQuestionIds"] = request.skippedQuestionIds
        if request.askedQuestionKeys is not None:
            session["askedQuestionKeys"] = request.askedQuestionKeys
        if request.currentQuestionId is not None:
            session["currentQuestionId"] = request.currentQuestionId
        if request.generatedQuestions is not None:
            session["generatedQuestions"] = request.generatedQuestions
        session["sessionVersion"] = int(session.get("sessionVersion", 1)) + 1

        # Save to Firestore immediately
        await firestore_service.save_advisor_session(uid, today, session)

        # If we need an AI follow-up question
        if request.currentStep == "adaptive_question" and request.followupCount < 2:
            try:
                profile = await firestore_service.get_profile(uid)
                answers_payload = {
                    "activities": session.get("selectedActivities", []),
                    "activity_details": session.get("activityDetails", {}),
                    "equipment": (session.get("answers") or {}).get("equipment_check", []),
                    "household": (session.get("answers") or {}).get("household_check", []),
                    "followup_answers": session.get("answers", {}),
                }
                env_ctx = _enrich_winter_context(request.environmental_context)

                ai_response = await question_engine.evaluate_next_step(
                    answers=answers_payload,
                    followup_count=request.followupCount,
                    environmental_context=env_ctx,
                    asked_question_ids=session.get("askedQuestionIds", []),
                    skipped_question_ids=session.get("skippedQuestionIds", []),
                    asked_question_keys=session.get("askedQuestionKeys", []),
                    custom_entries=session.get("customEntries", []),
                    planning_constraints=session.get("planningConstraints", []),
                    profile=profile,
                )

                # If AI generated a question, persist BEFORE returning
                if ai_response.status == "next_question" and ai_response.question:
                    gen_qs = session.get("generatedQuestions", [])
                    gen_qs.append(ai_response.question.model_dump())
                    session["generatedQuestions"] = gen_qs
                    session["followupCount"] = ai_response.followup_count
                    session["currentQuestionId"] = ai_response.question.question_id
                    asked_ids = list(session.get("askedQuestionIds", []))
                    if ai_response.question.question_id not in asked_ids:
                        asked_ids.append(ai_response.question.question_id)
                    session["askedQuestionIds"] = asked_ids
                    asked_keys = list(session.get("askedQuestionKeys", []))
                    if ai_response.question.semantic_key and ai_response.question.semantic_key not in asked_keys:
                        asked_keys.append(ai_response.question.semantic_key)
                    session["askedQuestionKeys"] = asked_keys

                if request.answer_event_id:
                    events = dict(session.get("processedAnswerEvents") or {})
                    events[request.answer_event_id] = ai_response.model_dump()
                    session["processedAnswerEvents"] = events

                await firestore_service.save_advisor_session(uid, today, session)
                return ai_response

            except Exception as e:
                logger.error(f"Question engine error: {e}")
                return AdvisorAnswerResponse(
                    status="ready_for_goals",
                    followup_count=request.followupCount,
                )

        default_resp = AdvisorAnswerResponse(
            status="ready_for_goals",
            followup_count=request.followupCount,
        )
        if request.answer_event_id:
            events = dict(session.get("processedAnswerEvents") or {})
            events[request.answer_event_id] = default_resp.model_dump()
            session["processedAnswerEvents"] = events
            await firestore_service.save_advisor_session(uid, today, session)
        return default_resp


# ─── POST /api/advisor/goals/save ───

@router.post("/goals/save", response_model=AdvisorSessionResponse)
async def save_generated_goals(
    request: GoalsSaveRequest,
    uid: str = Depends(get_current_user_id),
):
    """Save generated goals to the session and transition to reviewing_goals."""
    today = _today()
    session = await firestore_service.get_advisor_session(uid, today)

    if not session:
        raise HTTPException(status_code=404, detail="No active session.")

    session["generatedGoals"] = request.goals
    session["state"] = "reviewing_goals"
    session["currentStep"] = "goal_review"
    session["currentGoalIndex"] = 0
    session["goalDecisions"] = {}
    if request.aqiSnapshot:
        session["aqiSnapshot"] = request.aqiSnapshot
    if request.weatherSnapshot:
        session["weatherSnapshot"] = request.weatherSnapshot

    saved = await firestore_service.save_advisor_session(uid, today, session)
    return AdvisorSessionResponse(**saved)


# ─── POST /api/advisor/goals/{goal_id}/decision ───

@router.post("/goals/{goal_id}/decision")
async def handle_goal_decision(
    goal_id: str,
    request: GoalDecisionRequest,
    uid: str = Depends(get_current_user_id),
):
    """
    Record Add or Skip for a specific goal.
    Saves the goal to daily_goals if added.
    """
    today = _today()
    session = await firestore_service.get_advisor_session(uid, today)

    if not session:
        raise HTTPException(status_code=404, detail="No active session.")

    # Update goal decisions in session
    decisions = session.get("goalDecisions", {})
    decisions[goal_id] = request.decision
    session["goalDecisions"] = decisions
    session["currentGoalIndex"] = request.current_goal_index

    # Find the goal data from generated goals
    generated = session.get("generatedGoals", [])
    goal_data = next((g for g in generated if g.get("goal_id") == goal_id), None)

    if request.decision == "added" and goal_data:
        new_start = request.modified_start_time or goal_data.get("start_time", "")
        new_title = request.modified_title or goal_data.get("title", "")
        new_reason = request.modified_reason or goal_data.get("reason", "")
        new_priority = request.modified_priority or goal_data.get("priority", "medium")
        new_linked = request.modified_linked_activity or goal_data.get("linked_activity", "")

        # Update goal in generatedGoals
        goal_data["start_time"] = new_start
        goal_data["title"] = new_title
        goal_data["reason"] = new_reason
        goal_data["priority"] = new_priority
        goal_data["linked_activity"] = new_linked

        # If a fixed commitment's time changed, recalculate affected flexible goals
        is_fixed_goal = (
            goal_data.get("schedule_type") == "fixed"
            or goal_data.get("place_type") == "outdoor_essential"
        )
        if is_fixed_goal and request.modified_start_time:
            try:
                fixed_blocks = []
                for g in generated:
                    if g.get("schedule_type") == "fixed" or g.get("place_type") == "outdoor_essential":
                        s_m = parse_hhmm(g.get("start_time", "09:00"))
                        dur_m = int(g.get("duration_minutes", 60))
                        comm_m = int(g.get("commute_duration_minutes") or 0)
                        fixed_blocks.append((max(0, s_m - comm_m), s_m + dur_m + comm_m))

                for g in generated:
                    if g.get("goal_id") == goal_id:
                        continue
                    if g.get("schedule_type") != "fixed" and g.get("place_type") != "outdoor_essential":
                        dur_m = int(g.get("duration_minutes", 30))
                        slot = find_flexible_slot("06:00", "22:00", dur_m, fixed_blocks)
                        if slot:
                            g["start_time"] = slot[0]
                            g["end_time"] = slot[1]
                            s_m = parse_hhmm(slot[0])
                            fixed_blocks.append((s_m, s_m + dur_m))
            except Exception as recalc_err:
                logger.warning("Fixed commitment recalculation skipped: %s", recalc_err)

        session["generatedGoals"] = generated

        # Save to daily_goals collection
        daily_goal = {
            "goalId": goal_id,
            "sessionId": session.get("sessionId", ""),
            "userId": uid,
            "date": today,
            "title": new_title,
            "startTime": new_start,
            "durationMinutes": goal_data.get("duration_minutes", 30),
            "placeType": goal_data.get("place_type", "indoor"),
            "linkedActivity": new_linked,
            "reason": new_reason,
            "tips": goal_data.get("tips", []),
            "priority": new_priority,
            "status": "added",
            "createdAt": datetime.now(timezone.utc).isoformat(),
        }
        await firestore_service.save_daily_goal(daily_goal)
    elif request.decision == "skipped":
        # Remove from daily_goals if previously added
        existing = await firestore_service.get_goal(goal_id)
        if existing and existing.get("userId") == uid:
            existing["status"] = "skipped"
            await firestore_service.save_daily_goal(existing)

    # Check if all goals reviewed → mark completed
    if request.current_goal_index + 1 >= request.total_goals:
        session["state"] = "completed"
        session["currentStep"] = "completed"

    await firestore_service.save_advisor_session(uid, today, session)

    return {
        "status": "ok",
        "goal_id": goal_id,
        "decision": request.decision,
        "session_state": session.get("state"),
        "updated_goals": session.get("generatedGoals", []),
    }


# ─── POST /api/advisor/goals/generate (existing, now auth-protected) ───

@router.post("/goals/generate", response_model=GoalGenerateResponse)
async def handle_generate_goals(
    request: GoalGenerateRequest,
    uid: str = Depends(get_current_user_id),
):
    """Generate user-defined number of personalized daily goals."""
    try:
        if request.is_winter is None:
            weather_ctx = request.current_weather or {}
            aqi_ctx = request.current_aqi or {}
            request.is_winter = compute_winter_mode(
                temperature_c=weather_ctx.get("temperature_c") if weather_ctx.get("temperature_c") is not None else weather_ctx.get("temperature"),
                aqi=aqi_ctx.get("aqi"),
                latitude=weather_ctx.get("latitude") or aqi_ctx.get("latitude"),
            )

        # Add past goal history for personalization
        if not request.past_goal_history:
            try:
                history = await firestore_service.get_goal_history(uid, limit=30)
                request.past_goal_history = [
                    {
                        "title": g.get("title"),
                        "status": g.get("status"),
                        "date": g.get("date"),
                    }
                    for g in history
                ]
            except Exception as hist_err:
                logger.warning(f"Could not fetch goal history for {uid}: {hist_err}")
                request.past_goal_history = []

        response = await goal_engine.generate_goals(request)
        return response
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Goal generation failed: {str(e)}",
        )


from pydantic import BaseModel as _PydanticBaseModel
from typing import List as _List, Optional as _Optional
from app.core.llm import call_nvidia_json, get_nvidia_api_key


class GoalTimeCheckRequest(_PydanticBaseModel):
    title: str
    start_time: str
    duration_minutes: int = 60
    place_type: str = "indoor"
    hourly_aqi: _List[Dict[str, Any]] = []


class GoalTimeCheckResponse(_PydanticBaseModel):
    message: str
    has_better_time: bool
    suggested_time: _Optional[str] = None
    ai_powered: bool = False


class _GoalTimeAdviceLLM(_PydanticBaseModel):
    message: str


def _fmt_12h(hhmm: str) -> str:
    try:
        h, m = [int(x) for x in hhmm.split(":")[:2]]
        period = "PM" if h >= 12 else "AM"
        h12 = h % 12 or 12
        return f"{h12}:{m:02d} {period}"
    except Exception:
        return hhmm


@router.post("/check-goal-time", response_model=GoalTimeCheckResponse)
async def check_goal_time(
    request: GoalTimeCheckRequest,
    uid: str = Depends(get_current_user_id),
):
    """
    Compare a goal's chosen time against the 24-hour AQI forecast and return
    a natural, human-friendly AI suggestion without technical jargon.
    """
    parsed_hours = []
    for item in request.hourly_aqi or []:
        t_str = str(item.get("time", ""))
        aqi_val = item.get("aqi")
        if aqi_val is None:
            continue
        try:
            dt = datetime.fromisoformat(t_str.replace("Z", "+00:00"))
            parsed_hours.append({
                "hour": dt.hour,
                "time24": f"{dt.hour:02d}:00",
                "aqi": float(aqi_val),
                "band": str(item.get("band", "")),
            })
        except Exception:
            continue

    try:
        goal_hour = int((request.start_time or "09:00").split(":")[0])
    except Exception:
        goal_hour = 9

    scheduled = None
    best_window = None
    has_better_time = False
    suggested_time = None

    if parsed_hours:
        scheduled = min(parsed_hours, key=lambda x: abs(x["hour"] - goal_hour))
        waking = [x for x in parsed_hours if 6 <= x["hour"] <= 21]
        candidates = waking if waking else parsed_hours
        best_window = min(candidates, key=lambda x: x["aqi"])

        diff = scheduled["aqi"] - best_window["aqi"]
        is_outdoor = request.place_type == "outdoor_best_hour"
        if best_window["hour"] != scheduled["hour"] and (
            (is_outdoor and (diff >= 10 or scheduled["aqi"] > 100))
            or diff >= 20
            or (scheduled["aqi"] > 100 and best_window["aqi"] < scheduled["aqi"])
        ):
            has_better_time = True
            suggested_time = best_window["time24"]

    chosen_12h = _fmt_12h(request.start_time)
    suggested_12h = _fmt_12h(suggested_time) if suggested_time else None

    if has_better_time and suggested_12h:
        fallback_msg = (
            f"Air pollution is higher at {chosen_12h} for \"{request.title}\". "
            f"{suggested_12h} has cleaner air — would you like to move it to {suggested_12h}?"
        )
    else:
        fallback_msg = (
            f"Air pollution is low at {chosen_12h} for \"{request.title}\". "
            f"Would you like to save it for {chosen_12h}?"
        )

    ai_powered = False
    final_msg = fallback_msg

    if get_nvidia_api_key():
        sys_prompt = (
            "You are a direct, helpful personal air & health advisor. "
            "Write 1 to 2 short, clear sentences in plain everyday language. "
            "STRICT RULES: "
            "1) State air pollution directly (e.g., 'Air pollution is higher at ...', 'Air pollution is low at ...', 'cleaner air'). Never say 'air feels heavy' or 'heavy air'. "
            "2) ALWAYS write clock times in numeric format exactly as provided (e.g., '5:00 PM', '8:00 PM'). Never spell out times as words like 'five o'clock' or say 'later'. "
            "3) Never mention AQI scores, PM2.5 values, or technical labels like 'Moderate' or 'Low'. "
            "Return JSON: {\"message\": \"...\"}."
        )
        if has_better_time and suggested_12h:
            user_prompt = (
                f"Activity: {request.title}\n"
                f"User's chosen time: {chosen_12h}\n"
                f"Cleaner air time: {suggested_12h}\n"
                f"Setting: {'outdoors' if request.place_type == 'outdoor_best_hour' else 'indoors'}\n"
                f"Tell them directly that air pollution is higher at {chosen_12h} and ask if they want to move it to {suggested_12h} for cleaner air."
            )
        else:
            user_prompt = (
                f"Activity: {request.title}\n"
                f"User's chosen time: {chosen_12h}\n"
                f"Setting: {'outdoors' if request.place_type == 'outdoor_best_hour' else 'indoors'}\n"
                f"Tell them directly that air pollution is low at {chosen_12h} and ask if they'd like to save it for {chosen_12h}."
            )
        llm_res = await call_nvidia_json(
            system_prompt=sys_prompt,
            user_prompt=user_prompt,
            response_model=_GoalTimeAdviceLLM,
            temperature=0.4,
            timeout_seconds=10.0,
            max_tokens=160,
        )
        if llm_res and llm_res.message and llm_res.message.strip():
            final_msg = llm_res.message.strip()
            ai_powered = True

    return GoalTimeCheckResponse(
        message=final_msg,
        has_better_time=has_better_time,
        suggested_time=suggested_time,
        ai_powered=ai_powered,
    )
