"""
Goals endpoints — Module 7: Auth & Persistence

Endpoints:
  GET  /api/goals/today       — today's added goals
  GET  /api/goals/upcoming    — upcoming added goals (after today)
  POST /api/goals             — create a custom goal (today or upcoming)
  PUT  /api/goals/{goal_id}   — mark done / undo / edit goal fields
"""
from fastapi import APIRouter, HTTPException, Depends
from datetime import date, datetime, timezone
import uuid

from app.core.auth import get_current_user_id
from app.services.firestore_service import firestore_service
from app.schemas.session import (
    TodayGoalsResponse,
    DailyGoalResponse,
    GoalCreateRequest,
    GoalUpdateRequest,
)

router = APIRouter()


def _today() -> str:
    return date.today().isoformat()


def _to_goal_response(g: dict) -> DailyGoalResponse:
    return DailyGoalResponse(
        goalId=g.get("goalId", ""),
        sessionId=g.get("sessionId", ""),
        userId=g.get("userId", ""),
        date=g.get("date", ""),
        title=g.get("title", ""),
        startTime=g.get("startTime", ""),
        durationMinutes=g.get("durationMinutes", 0),
        placeType=g.get("placeType", "indoor"),
        linkedActivity=g.get("linkedActivity", ""),
        reason=g.get("reason", ""),
        tips=g.get("tips", []),
        priority=g.get("priority", "medium"),
        status=g.get("status", "added"),
        createdAt=g.get("createdAt") or g.get("updatedAt"),
        completedAt=g.get("completedAt"),
    )


@router.get("/today", response_model=TodayGoalsResponse)
async def get_today_goals(uid: str = Depends(get_current_user_id)):
    """Get today's added (non-skipped) goals, sorted by start time."""
    today = _today()
    all_goals = await firestore_service.get_daily_goals(uid, today)

    # Only return added/done goals (not skipped)
    active_goals = [g for g in all_goals if g.get("status") in ("added", "done")]
    goals = [_to_goal_response(g) for g in active_goals]

    total_duration = sum(g.durationMinutes for g in goals)
    completed = sum(1 for g in goals if g.status == "done")

    return TodayGoalsResponse(
        goals=goals,
        total_count=len(goals),
        total_duration_minutes=total_duration,
        completed_count=completed,
    )


@router.get("/upcoming", response_model=TodayGoalsResponse)
async def get_upcoming_goals(uid: str = Depends(get_current_user_id)):
    """Get upcoming added (non-skipped) goals scheduled after today."""
    today = _today()
    all_goals = await firestore_service.get_upcoming_goals(uid, today)
    active_goals = [g for g in all_goals if g.get("status") in ("added", "done")]
    goals = [_to_goal_response(g) for g in active_goals]

    total_duration = sum(g.durationMinutes for g in goals)
    completed = sum(1 for g in goals if g.status == "done")

    return TodayGoalsResponse(
        goals=goals,
        total_count=len(goals),
        total_duration_minutes=total_duration,
        completed_count=completed,
    )


@router.post("", response_model=DailyGoalResponse)
async def create_goal(
    request: GoalCreateRequest,
    uid: str = Depends(get_current_user_id),
):
    """Create a custom goal for today or an upcoming date."""
    title = request.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Goal title is required.")

    target_date = (request.date or _today()).strip()
    now_iso = datetime.now(timezone.utc).isoformat()
    goal_id = f"custom_{int(datetime.now(timezone.utc).timestamp() * 1000)}_{uuid.uuid4().hex[:6]}"

    goal_data = {
        "goalId": goal_id,
        "sessionId": "custom",
        "userId": uid,
        "date": target_date,
        "title": title,
        "startTime": request.start_time,
        "durationMinutes": max(5, request.duration_minutes),
        "placeType": request.place_type,
        "linkedActivity": request.linked_activity or title,
        "reason": request.reason.strip() or "Added to your daily plan.",
        "tips": request.tips or ["Check local air quality before heading out."],
        "priority": request.priority,
        "status": "added",
        "createdAt": now_iso,
        "updatedAt": now_iso,
    }

    saved = await firestore_service.save_daily_goal(goal_data)
    return _to_goal_response(saved)


@router.put("/{goal_id}", response_model=DailyGoalResponse)
async def update_goal(
    goal_id: str,
    request: GoalUpdateRequest,
    uid: str = Depends(get_current_user_id),
):
    """Mark a goal as done/undo or update goal details."""
    goal = await firestore_service.get_goal(goal_id)

    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found.")

    if goal.get("userId") != uid:
        raise HTTPException(status_code=403, detail="Access denied.")

    if request.title is not None and request.title.strip():
        goal["title"] = request.title.strip()
    if request.start_time is not None:
        goal["startTime"] = request.start_time
    if request.duration_minutes is not None:
        goal["durationMinutes"] = max(5, request.duration_minutes)
    if request.place_type is not None:
        goal["placeType"] = request.place_type
    if request.linked_activity is not None:
        goal["linkedActivity"] = request.linked_activity
    if request.reason is not None:
        goal["reason"] = request.reason.strip()
    if request.priority is not None:
        goal["priority"] = request.priority
    if request.date is not None and request.date.strip():
        goal["date"] = request.date.strip()

    if request.status is not None:
        goal["status"] = request.status
        if request.status == "done":
            goal["completedAt"] = datetime.now(timezone.utc).isoformat()
        else:
            goal.pop("completedAt", None)

    updated = await firestore_service.save_daily_goal(goal)
    return _to_goal_response(updated)
