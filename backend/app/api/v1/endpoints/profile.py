"""
Profile endpoints — Module 7: Auth & Persistence

Endpoints:
  GET /api/profile       — get user profile (household, equipment)
  PUT /api/profile       — update profile
"""
from fastapi import APIRouter, Depends

from app.core.auth import get_current_user_id
from app.services.firestore_service import firestore_service
from app.schemas.session import ProfileResponse, ProfileUpdateRequest

router = APIRouter()


@router.get("/profile", response_model=ProfileResponse)
async def get_profile(uid: str = Depends(get_current_user_id)):
    """Get the user's saved profile (household, equipment)."""
    profile = await firestore_service.get_profile(uid)
    if not profile:
        return ProfileResponse(userId=uid)
    return ProfileResponse(
        userId=profile.get("userId", uid),
        household=profile.get("household", []),
        equipment=profile.get("equipment", []),
        preferredLocation=profile.get("preferredLocation"),
        updatedAt=profile.get("updatedAt"),
    )


@router.put("/profile", response_model=ProfileResponse)
async def update_profile(
    request: ProfileUpdateRequest,
    uid: str = Depends(get_current_user_id),
):
    """Update the user's profile. Used for 'Same as before?' reuse."""
    existing = await firestore_service.get_profile(uid) or {}

    if request.household is not None:
        existing["household"] = request.household
    if request.equipment is not None:
        existing["equipment"] = request.equipment
    if request.preferredLocation is not None:
        existing["preferredLocation"] = request.preferredLocation

    saved = await firestore_service.save_profile(uid, existing)
    return ProfileResponse(
        userId=saved.get("userId", uid),
        household=saved.get("household", []),
        equipment=saved.get("equipment", []),
        preferredLocation=saved.get("preferredLocation"),
        updatedAt=saved.get("updatedAt"),
    )
