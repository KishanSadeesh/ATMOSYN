from fastapi import APIRouter, HTTPException
from typing import Dict, Any
from app.schemas.user import UserProfile, UserProfileUpdate, HouseholdUpdate
from app.services.firestore_service import firestore_service

router = APIRouter()

# Default session user for MVP/testing
DEFAULT_USER_ID = "usr_default_01"

@router.get("/users/me", response_model=UserProfile)
async def get_current_user_profile():
    """
    Fetch the active user's profile and preferences.
    """
    data = await firestore_service.get_user(DEFAULT_USER_ID)
    if data:
        return UserProfile.model_validate(data)
    # Default profile
    profile = UserProfile(user_id=DEFAULT_USER_ID)
    await firestore_service.save_user(DEFAULT_USER_ID, profile.model_dump())
    return profile

@router.put("/users/me", response_model=UserProfile)
async def update_user_profile(updates: UserProfileUpdate):
    """
    Update preferred location, email, or name.
    """
    current = await firestore_service.get_user(DEFAULT_USER_ID) or UserProfile(user_id=DEFAULT_USER_ID).model_dump()
    for field, val in updates.model_dump(exclude_unset=True).items():
        if val is not None:
            current[field] = val
    await firestore_service.save_user(DEFAULT_USER_ID, current)
    return UserProfile.model_validate(current)

@router.get("/households")
async def get_household_profile():
    """
    Fetch household members and sensitivities.
    """
    data = await firestore_service.get_household(DEFAULT_USER_ID)
    if not data:
        data = {
            "members": ["Myself"],
            "special_considerations": [],
            "available_indoor_equipment": ["HEPA purifier"],
            "preferences": ""
        }
        await firestore_service.save_household(DEFAULT_USER_ID, data)
    return data

@router.put("/households")
async def update_household_profile(update: HouseholdUpdate):
    """
    Update household members, IAQ equipment, and sensitivity tags.
    """
    saved = await firestore_service.save_household(DEFAULT_USER_ID, update.model_dump())
    return saved
