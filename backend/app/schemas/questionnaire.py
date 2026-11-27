from pydantic import BaseModel, Field
from typing import List, Optional
from enum import Enum

class ActivityCategory(str, Enum):
    OUTDOOR = "Outdoor"
    INDOOR = "Indoor"
    TRAVEL = "Travel"

class TimeSlot(str, Enum):
    EARLY_MORNING = "Early Morning (5-8 AM)"
    MORNING = "Morning (8-11 AM)"
    AFTERNOON = "Afternoon (11 AM-3 PM)"
    EVENING = "Evening (3-6 PM)"
    NIGHT = "Night (6 PM onwards)"
    FLEXIBLE = "Flexible"

class ActivityItem(BaseModel):
    id: str
    name: str
    category: ActivityCategory
    preferred_time_slot: TimeSlot
    duration_minutes: int = Field(ge=5, le=720, default=30)
    is_flexible: bool = True
    custom_notes: Optional[str] = None

class HouseholdProfile(BaseModel):
    members: List[str] = Field(default_factory=lambda: ["Myself"])
    has_children_under_5: bool = False
    has_children_5_to_12: bool = False
    has_teenagers: bool = False
    has_adults: bool = True
    has_elderly: bool = False
    has_asthma: bool = False
    has_respiratory_condition: bool = False
    has_pollution_sensitivity: bool = False
    is_pregnant: bool = False

class IndoorFacilities(BaseModel):
    has_hepa_purifier: bool = False
    has_ac: bool = False
    has_exhaust_fan: bool = False
    has_kitchen_chimney: bool = False
    has_ventilation: bool = False
    can_open_windows: bool = True
    has_plants: bool = False
    none_of_above: bool = False
    not_sure: bool = False

class LocationSelection(BaseModel):
    location_name: str
    latitude: float
    longitude: float
    station_id: Optional[str] = None
    station_name: Optional[str] = None

class QuestionnaireSubmission(BaseModel):
    activities: List[ActivityItem]
    household: HouseholdProfile
    indoor_facilities: IndoorFacilities
    location: LocationSelection
    additional_preferences: Optional[str] = None
