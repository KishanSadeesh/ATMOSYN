from fastapi import APIRouter, Query, HTTPException
from typing import Optional, List, Dict, Any
from app.services.aqi_service import aqi_service
from app.schemas.aqi import AQIResponse

router = APIRouter()

@router.get("/current", response_model=AQIResponse)
async def get_current_air_quality(
    lat: float = Query(28.6139, description="Latitude, defaults to Delhi"),
    lon: float = Query(77.2090, description="Longitude, defaults to Delhi"),
    station_id: Optional[str] = Query(None, description="Optional specific station ID")
):
    """
    Fetch current AQI, pollutants breakdown, and diurnal forecast.
    """
    try:
        return await aqi_service.get_air_quality(lat=lat, lon=lon, station_id=station_id)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Failed to retrieve air quality data: {str(e)}")

@router.get("/stations", response_model=List[Dict[str, Any]])
async def list_monitoring_stations():
    """
    List available reference monitoring stations.
    """
    return aqi_service.list_stations()
