from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import datetime, timezone

class UserProfile(BaseModel):
    user_id: str
    name: str = "Air Guardian User"
    email: Optional[str] = "user@urbanairguardian.local"
    preferred_location: str = "Delhi, India"
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class UserProfileUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    preferred_location: Optional[str] = None

class HouseholdUpdate(BaseModel):
    members: List[str] = Field(default_factory=lambda: ["Myself"])
    special_considerations: List[str] = Field(default_factory=list)
    available_indoor_equipment: List[str] = Field(default_factory=list)
    preferences: Optional[str] = None
