from pydantic import BaseModel, Field, field_validator, model_validator
from typing import List, Optional, Dict, Any, Literal
import re

class AdvisorOption(BaseModel):
    id: str
    label: str
    icon: Optional[str] = "circle"

    @field_validator("label")
    @classmethod
    def check_label_length(cls, v: str) -> str:
        words = v.strip().split()
        if len(words) > 3:
            raise ValueError(f"Option label exceeds 3 words: '{v}' ({len(words)} words)")
        return v.strip()

class AdvisorQuestion(BaseModel):
    question_id: str
    semantic_key: Optional[str] = None
    target_field: Optional[str] = None
    activity_id: Optional[str] = None
    text: str
    type: Literal["single", "multi"] = "single"
    options: List[AdvisorOption] = Field(min_length=2, max_length=5)
    allow_skip: bool = True
    source: Literal["core", "ai"] = "ai"

    @field_validator("text")
    @classmethod
    def check_text_length(cls, v: str) -> str:
        words = v.strip().split()
        if len(words) > 8:
            raise ValueError(f"Question text exceeds 8 words: '{v}' ({len(words)} words)")
        return v.strip()

class AdvisorAnswerRequest(BaseModel):
    answers: Dict[str, Any] = Field(default_factory=dict)
    followup_count: int = Field(default=0, ge=0, le=2)
    environmental_context: Optional[Dict[str, Any]] = None
    asked_question_ids: List[str] = Field(default_factory=list)
    skipped_question_ids: List[str] = Field(default_factory=list)
    asked_question_keys: List[str] = Field(default_factory=list)
    custom_entries: List[Dict[str, Any]] = Field(default_factory=list)
    planning_constraints: List[Dict[str, Any]] = Field(default_factory=list)
    profile: Optional[Dict[str, Any]] = None
    answer_event_id: Optional[str] = None
    session_version: Optional[int] = None


# --- PART 4: CUSTOM ENTRY PARSING SCHEMAS ---

class CustomEntryParseRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=500)
    selected_activities: List[str] = Field(default_factory=list)
    existing_custom_entries: List[Dict[str, Any]] = Field(default_factory=list)
    planning_constraints: List[Dict[str, Any]] = Field(default_factory=list)
    activity_details: Dict[str, Any] = Field(default_factory=dict)
    answers: Dict[str, Any] = Field(default_factory=dict)

    @field_validator("text")
    @classmethod
    def validate_non_empty_text(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Custom entry text cannot be empty.")
        if len(cleaned) > 500:
            raise ValueError("Custom entry text must be 500 characters or fewer.")
        return cleaned


class ParsedCustomEntry(BaseModel):
    entry_type: Literal["activity", "constraint"] = "activity"
    description: str = Field(..., min_length=1, max_length=300)
    environment: Literal["indoor", "outdoor", "both", "unknown"] = "unknown"
    involves_travel: bool = False
    schedule_type: Literal["fixed", "flexible", "unknown"] = "unknown"
    explicit_date: Optional[str] = None
    explicit_start_time: Optional[str] = Field(default=None, pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")
    explicit_end_time: Optional[str] = Field(default=None, pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")
    explicit_time_window: Optional[str] = None
    explicit_duration_minutes: Optional[int] = Field(default=None, ge=1, le=1440)
    missing_fields: List[str] = Field(default_factory=list)
    ambiguities: List[str] = Field(default_factory=list)
    needs_clarification: bool = False


class CustomEntryParseResponse(BaseModel):
    entry_id: str
    original_text: str
    parsed: ParsedCustomEntry
    source: Literal["nvidia_ai", "fallback"] = "nvidia_ai"

class AdvisorAnswerResponse(BaseModel):
    status: Literal["next_question", "ready_for_goals"]
    question: Optional[AdvisorQuestion] = None
    followup_count: int = 0

# --- MODULE 5: GOAL ENGINE SCHEMAS ---

def _time_to_minutes(time_str: str) -> int:
    match = re.match(r"^(\d{1,2}):(\d{2})$", time_str.strip())
    if not match:
        raise ValueError(f"Invalid time format: {time_str}. Expected HH:MM")
    h, m = int(match.group(1)), int(match.group(2))
    if not (0 <= h <= 23 and 0 <= m <= 59):
        raise ValueError(f"Time out of range: {time_str}")
    return h * 60 + m

class GoalItem(BaseModel):
    goal_id: str
    title: str = Field(description="Goal title strictly <= 6 words")
    start_time: str = Field(description="Start time in HH:MM format", pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")
    end_time: Optional[str] = Field(default=None, description="Optional end time in HH:MM format", pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")
    duration_minutes: int = Field(ge=5, le=1440, description="Duration in minutes (up to 24h for fixed/all-day)")
    schedule_type: Optional[Literal["fixed", "flexible"]] = None
    schedule_basis: Optional[str] = None
    commute_duration_minutes: Optional[int] = Field(default=None, ge=0, le=300)
    place_type: Literal["indoor", "outdoor_essential", "outdoor_best_hour"]
    linked_activity: Optional[str] = Field(default="Air care")
    linked_activity_ids: Optional[List[str]] = None
    reason: str = Field(description="Short reason strictly <= 12 words")
    tips: List[str] = Field(default_factory=list, max_length=2)
    priority: Literal["high", "medium", "low"] = "medium"

    @field_validator("linked_activity", mode="before")
    @classmethod
    def default_linked_activity(cls, v: Any) -> str:
        if not v or not isinstance(v, str) or not v.strip():
            return "Air care"
        return v.strip()

    @field_validator("title")
    @classmethod
    def check_title_words(cls, v: str) -> str:
        words = v.strip().split()
        if len(words) > 6:
            raise ValueError(f"Goal title exceeds 6 words: '{v}' ({len(words)} words)")
        return v.strip()

    @field_validator("reason")
    @classmethod
    def check_reason_words(cls, v: str) -> str:
        words = v.strip().split()
        if len(words) > 12:
            raise ValueError(f"Goal reason exceeds 12 words: '{v}' ({len(words)} words)")
        # Safety check: no medical claims or "completely safe"
        lower = v.lower()
        if "completely safe" in lower or "100% safe" in lower:
            raise ValueError(f"Forbidden absolute safety claim in reason: '{v}'")
        return v.strip()

    @field_validator("tips")
    @classmethod
    def check_tips(cls, v: List[str]) -> List[str]:
        if len(v) > 2:
            raise ValueError("Maximum 2 tips permitted per goal")
        for tip in v:
            words = tip.strip().split()
            if len(words) > 8:
                raise ValueError(f"Tip exceeds 8 words: '{tip}' ({len(words)} words)")
            lower = tip.lower()
            if "completely safe" in lower or "cure" in lower:
                raise ValueError(f"Forbidden absolute claim in tip: '{tip}'")
        return [t.strip() for t in v]

class GoalGenerateRequest(BaseModel):
    answers: Dict[str, Any] = Field(default_factory=dict)
    current_aqi: Optional[Dict[str, Any]] = None
    hourly_aqi: Optional[List[Dict[str, Any]]] = None
    current_weather: Optional[Dict[str, Any]] = None
    hourly_weather: Optional[List[Dict[str, Any]]] = None
    is_winter: Optional[bool] = None
    past_goal_history: Optional[List[Dict[str, Any]]] = None
    target_goal_count: Optional[int] = Field(default=None, ge=1, le=10)
    allow_fewer_goals: bool = False
    prioritized_activities: Optional[List[str]] = None
    custom_entries: Optional[List[Dict[str, Any]]] = None
    planning_constraints: Optional[List[Dict[str, Any]]] = None

class GoalGenerateResponse(BaseModel):
    status: Literal["ok", "insufficient_activities", "needs_prioritization"] = "ok"
    goals: List[GoalItem] = Field(default_factory=list, max_length=10)
    total_goals: int = 0
    target_goal_count: Optional[int] = None
    available_activity_count: int = 0
    message: Optional[str] = None
    total_duration_minutes: int = 0
    indoor_count: int = 0
    outdoor_count: int = 0
    is_hourly_available: bool = True

    @model_validator(mode="after")
    def validate_goals_schedule(self) -> "GoalGenerateResponse":
        if self.status != "ok":
            self.total_goals = len(self.goals)
            return self

        goals = self.goals
        if len(goals) < 1:
            raise ValueError("At least 1 goal is required when status is 'ok'")

        # Verify chronological order and no overlapping intervals (ignoring overnight wrap after 24h)
        parsed_intervals = []
        for g in goals:
            start_min = _time_to_minutes(g.start_time)
            end_min = start_min + g.duration_minutes
            parsed_intervals.append((start_min, end_min, g.goal_id))

        for i in range(len(parsed_intervals) - 1):
            curr_start, curr_end, curr_id = parsed_intervals[i]
            next_start, _, next_id = parsed_intervals[i + 1]
            if curr_start > next_start:
                raise ValueError(f"Goals are not in chronological order: {curr_id} starts at {goals[i].start_time} after {next_id} at {goals[i+1].start_time}")
            if curr_end > next_start:
                raise ValueError(f"Goal overlap detected: {curr_id} (ends at minute {curr_end}) overlaps with {next_id} (starts at minute {next_start})")

        self.total_goals = len(goals)
        self.total_duration_minutes = sum(g.duration_minutes for g in goals)
        self.indoor_count = sum(1 for g in goals if g.place_type == "indoor")
        self.outdoor_count = sum(1 for g in goals if g.place_type in ["outdoor_essential", "outdoor_best_hour"])
        return self
