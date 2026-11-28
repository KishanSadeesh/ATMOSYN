from fastapi import APIRouter, Query
from app.services.weather_service import weather_service
from app.services.winter_service import compute_winter_mode
from app.schemas.weather import CurrentWeatherResponse, HourlyWeatherResponse

router = APIRouter()

@router.get("/current", response_model=CurrentWeatherResponse)
async def get_current_weather(
    lat: float = Query(11.0168, description="Latitude (default: Coimbatore)"),
    lon: float = Query(76.9558, description="Longitude (default: Coimbatore)"),
    location_name: str = Query("Coimbatore", description="Location name")
):
    """
    Fetch real-time weather metrics (temperature, humidity, wind, precipitation) from Open-Meteo.
    """
    res = await weather_service.get_current_weather(lat=lat, lon=lon, location_name=location_name)
    res.is_winter = compute_winter_mode(
        temperature_c=res.current.temperature_c if res.current else None,
        latitude=lat,
    )
    return res

@router.get("/hourly", response_model=HourlyWeatherResponse)
async def get_hourly_weather(
    lat: float = Query(11.0168, description="Latitude"),
    lon: float = Query(76.9558, description="Longitude"),
    location_name: str = Query("Coimbatore", description="Location name")
):
    """
    Fetch 24-hour hourly weather forecast from Open-Meteo tagged 'forecast'.
    """
    return await weather_service.get_hourly_weather(lat=lat, lon=lon, location_name=location_name)
