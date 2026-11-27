from fastapi import APIRouter, Query
from typing import Optional
from app.services.location_service import location_service
from app.schemas.location import LocationResolveResponse

router = APIRouter()

@router.get("/resolve", response_model=LocationResolveResponse)
async def resolve_location(
    query: Optional[str] = Query(None, description="City or locality name to search"),
    lat: Optional[float] = Query(None, description="Latitude for reverse geocode"),
    lon: Optional[float] = Query(None, description="Longitude for reverse geocode")
):
    """
    Resolve location from either a search string (e.g. 'Coimbatore') or GPS coordinates.
    """
    return await location_service.resolve(query=query, lat=lat, lon=lon)
