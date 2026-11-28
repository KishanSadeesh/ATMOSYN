"""
Pydantic schemas for advisor sessions, goals persistence, and profiles.
Maps to Firestore collections defined in decisions.md.
"""
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any, Literal
from datetime import datetime, timezone


# ───────── Advisor Session ─────────

AdvisorState = Literal["not_started", "asking", "reviewing_goals", "completed", "expired"]


class AdvisorSessionResponse(BaseModel):
    """Returned by GET /api/advisor/session"""
    sessionId: str = ""
    userId: str = ""
    date: str = ""
    state: AdvisorState = "not_started"
    currentStep: str = "activities"  # activities | activity_details | adaptive_question | goal_loading | goal_review | completed
    currentActivityIndex: int = 0
    currentGoalIndex: int = 0
    targetGoalCount: Optional[int] = None
    prioritizedActivities: List[str] = Field(default_factory=list)
    answers: Dict[str, Any] = Field(default_factory=dict)
    selectedActivities: List[str] = Field(default_factory=list)
    customEntries: List[Dict[str, Any]] = Field(default_factory=list)
    planningConstraints: List[Dict[str, Any]] = Field(default_factory=list)
    activityDetails: Dict[str, Any] = Field(default_factory=dict)
    followupCount: int = 0
    askedQuestionIds: List[str] = Field(default_factory=list)
    answeredQuestionIds: List[str] = Field(default_factory=list)
    skippedQuestionIds: List[str] = Field(default_factory=list)
    askedQuestionKeys: List[str] = Field(default_factory=list)
    currentQuestionId: Optional[str] = None
    sessionVersion: int = 1
    processedAnswerEvents: Dict[str, Any] = Field(default_factory=dict)
    generatedQuestions: List[Dict[str, Any]] = Field(default_factory=list)
    generatedGoals: List[Dict[str, Any]] = Field(default_factory=list)
    goalDecisions: Dict[str, str] = Field(default_factory=dict)
    aqiSnapshot: Optional[Dict[str, Any]] = None
    weatherSnapshot: Optional[Dict[str, Any]] = None
    updatedAt: str = ""


class StartSessionRequest(BaseModel):
    """POST /api/advisor/start — start new or restart (Start Over)"""
    date: Optional[str] = None  # defaults to today


class AnswerSaveRequest(BaseModel):
    """POST /api/advisor/answer — save an answer and get next question"""
    # Session tracking
    currentStep: str
    currentActivityIndex: int = 0
    # The specific answer being saved
    selectedActivities: Optional[List[str]] = None
    customEntries: Optional[List[Dict[str, Any]]] = None
    planningConstraints: Optional[List[Dict[str, Any]]] = None
    activityDetails: Optional[Dict[str, Any]] = None
    questionAnswers: Optional[Dict[str, Any]] = None
    followupCount: int = 0
    askedQuestionIds: Optional[List[str]] = None
    answeredQuestionIds: Optional[List[str]] = None
    skippedQuestionIds: Optional[List[str]] = None
    askedQuestionKeys: Optional[List[str]] = None
    currentQuestionId: Optional[str] = None
    sessionVersion: Optional[int] = None
    answer_event_id: Optional[str] = None
    generatedQuestions: Optional[List[Dict[str, Any]]] = None
    # Environmental context for AI follow-up
    environmental_context: Optional[Dict[str, Any]] = None


class GoalDecisionRequest(BaseModel):
    """POST /api/advisor/goals/{goal_id}/decision"""
    decision: Literal["added", "skipped"]
    # Optional modified fields from User Review & Control
    modified_start_time: Optional[str] = None
    modified_title: Optional[str] = None
    modified_reason: Optional[str] = None
    modified_priority: Optional[Literal["high", "medium", "low"]] = None
    modified_linked_activity: Optional[str] = None
    # Current goal index to track progress
    current_goal_index: int = 0
    # Total goals for detecting completion
    total_goals: int = 0


class GoalsSaveRequest(BaseModel):
    """Save generated goals to the session"""
    goals: List[Dict[str, Any]]
    aqiSnapshot: Optional[Dict[str, Any]] = None
    weatherSnapshot: Optional[Dict[str, Any]] = None


# ───────── Daily Goals ─────────

class DailyGoalResponse(BaseModel):
    goalId: str
    sessionId: str = ""
    userId: str = ""
    date: str = ""
    title: str = ""
    startTime: str = ""
    durationMinutes: int = 0
    placeType: str = "indoor"
    linkedActivity: str = ""
    reason: str = ""
    tips: List[str] = Field(default_factory=list)
    priority: str = "medium"
    status: str = "added"  # added | skipped | done
    completedAt: Optional[str] = None


class GoalUpdateRequest(BaseModel):
    """PUT /api/goals/{goal_id} — mark done/undo"""
    status: Literal["added", "done"]


class TodayGoalsResponse(BaseModel):
    goals: List[DailyGoalResponse] = Field(default_factory=list)
    total_count: int = 0
    total_duration_minutes: int = 0
    completed_count: int = 0


# ───────── Profile ─────────

class ProfileResponse(BaseModel):
    userId: str = ""
    household: List[str] = Field(default_factory=list)
    equipment: List[str] = Field(default_factory=list)
    preferredLocation: Optional[str] = None
    updatedAt: Optional[str] = None


class ProfileUpdateRequest(BaseModel):
    household: Optional[List[str]] = None
    equipment: Optional[List[str]] = None
    preferredLocation: Optional[str] = None
