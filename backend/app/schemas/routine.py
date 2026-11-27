from pydantic import BaseModel, Field
from typing import List, Optional
from enum import Enum

class PriorityEnum(str, Enum):
    HIGH = "High"
    MEDIUM = "Medium"
    LOW = "Low"

class LocationTypeEnum(str, Enum):
    INDOOR = "Indoor"
    OUTDOOR = "Outdoor"
    TRANSIT = "Transit"

class ActionTypeEnum(str, Enum):
    AS_PLANNED = "As Planned"
    RESCHEDULED = "Rescheduled"
    MODIFIED = "Modified"
    ALTERNATIVE = "Alternative"
    PRECAUTION = "Precaution"

class TaskItem(BaseModel):
    task_id: str
    title: str
    description: str
    category: str
    scheduled_time: str
    estimated_duration_minutes: int
    priority: PriorityEnum
    location_type: LocationTypeEnum
    action_type: ActionTypeEnum
    reason: str
    precautions: List[str] = Field(default_factory=list)
    is_completed: bool = False

class AQIContext(BaseModel):
    value: int
    category: str
    standard: str = "Indian National AQI"
    source: str
    station_name: str
    timestamp: str

class WeatherContext(BaseModel):
    temperature_c: float
    humidity_percent: int
    wind_speed_kmh: float
    description: str

class RoutineResponse(BaseModel):
    routine_id: str
    routine_title: str
    location: str
    generated_at: str
    aqi_context: AQIContext
    weather_context: WeatherContext
    daily_summary: str
    tasks: List[TaskItem]
    alternative_suggestions: List[str] = Field(default_factory=list)
    important_notes: List[str] = Field(default_factory=list)

class TaskStatusUpdate(BaseModel):
    is_completed: bool
