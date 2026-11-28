"""
Goals endpoints — Module 7: Auth & Persistence

Endpoints:
  GET /api/goals/today        — today's added goals
  PUT /api/goals/{goal_id}    — mark done / undo
"""
from fastapi import APIRouter, HTTPException, Depends
from datetime import date

from app.core.auth import get_current_user_id
from app.services.firestore_service import firestore_service
from app.schemas.session import (
    TodayGoalsResponse,
    DailyGoalResponse,
    GoalUpdateRequest,
)

router = APIRouter()


def _today() -> str:
    return date.today().isoformat()


@router.get("/today", response_model=TodayGoalsResponse)
async def get_today_goals(uid: str = Depends(get_current_user_id)):
    """Get today's added (non-skipped) goals, sorted by start time."""
    today = _today()
    all_goals = await firestore_service.get_daily_goals(uid, today)

    # Only return added/done goals (not skipped)
    active_goals = [g for g in all_goals if g.get("status") in ("added", "done")]

    goals = [
        DailyGoalResponse(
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
            completedAt=g.get("completedAt"),
        )
        for g in active_goals
    ]

    total_duration = sum(g.durationMinutes for g in goals)
    completed = sum(1 for g in goals if g.status == "done")

    return TodayGoalsResponse(
        goals=goals,
        total_count=len(goals),
        total_duration_minutes=total_duration,
        completed_count=completed,
    )


@router.put("/{goal_id}", response_model=DailyGoalResponse)
async def update_goal(
    goal_id: str,
    request: GoalUpdateRequest,
    uid: str = Depends(get_current_user_id),
):
    """Mark a goal as done or undo (back to added)."""
    goal = await firestore_service.get_goal(goal_id)

    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found.")

    if goal.get("userId") != uid:
        raise HTTPException(status_code=403, detail="Access denied.")

    updated = await firestore_service.update_goal_status(goal_id, request.status)

    return DailyGoalResponse(
        goalId=updated.get("goalId", ""),
        sessionId=updated.get("sessionId", ""),
        userId=updated.get("userId", ""),
        date=updated.get("date", ""),
        title=updated.get("title", ""),
        startTime=updated.get("startTime", ""),
        durationMinutes=updated.get("durationMinutes", 0),
        placeType=updated.get("placeType", "indoor"),
        linkedActivity=updated.get("linkedActivity", ""),
        reason=updated.get("reason", ""),
        tips=updated.get("tips", []),
        priority=updated.get("priority", "medium"),
        status=updated.get("status", "added"),
        completedAt=updated.get("completedAt"),
    )
