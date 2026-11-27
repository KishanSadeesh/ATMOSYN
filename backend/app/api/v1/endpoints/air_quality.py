from fastapi import APIRouter, Query
from typing import Optional
from app.services.aqi_service import aqi_service
from app.schemas.aqi import CurrentAQIResponse, HourlyAQIResponse

router = APIRouter()

@router.get("/current", response_model=CurrentAQIResponse)
async def get_current_air_quality(
    lat: float = Query(11.0168, description="Latitude (default: Coimbatore)"),
    lon: float = Query(76.9558, description="Longitude (default: Coimbatore)"),
    city: Optional[str] = Query(None, description="Optional city name for station matching")
):
    """
    Fetch current AQI, official category, meter band, and pollutant levels.
    Prefers CPCB / data.gov.in, falls back to OpenAQ v3, and Open-Meteo atmospheric observation.
    """
    return await aqi_service.get_current_aqi(lat=lat, lon=lon, city=city)

@router.get("/hourly", response_model=HourlyAQIResponse)
async def get_hourly_air_quality(
    lat: float = Query(11.0168, description="Latitude"),
    lon: float = Query(76.9558, description="Longitude"),
    location_name: str = Query("Coimbatore", description="Location name for reference")
):
    """
    Fetch next 24 hours of modeled air quality from Open-Meteo.
    Normalized into Indian NAQI with Low, Moderate, High bands and tagged 'forecast'.
    """
    return await aqi_service.get_hourly_aqi(lat=lat, lon=lon, location_name=location_name)
