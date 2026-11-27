from fastapi import APIRouter, Query, HTTPException
from app.services.weather_service import weather_service
from app.schemas.weather import WeatherResponse

router = APIRouter()

@router.get("/current", response_model=WeatherResponse)
async def get_weather(
    lat: float = Query(28.6139, description="Latitude"),
    lon: float = Query(77.2090, description="Longitude"),
    location_name: str = Query("Selected Location", description="Location name")
):
    """
    Fetch real-time weather and 24h hourly forecast from Open-Meteo.
    """
    try:
        return await weather_service.get_weather(lat=lat, lon=lon, location_name=location_name)
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Failed to fetch weather data: {str(e)}")
