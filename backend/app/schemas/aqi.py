from pydantic import BaseModel, Field
from typing import Optional, Dict, List
from datetime import datetime

class AQIStation(BaseModel):
    station_id: str
    station_name: str
    city: str
    state: str
    latitude: float
    longitude: float
    aqi: int
    category: str
    standard: str = "Indian National AQI"
    dominant_pollutant: str = "PM2.5"
    timestamp: str
    source: str

class HourlyAQIItem(BaseModel):
    hour: str
    aqi: int
    category: str
    pm25: Optional[float] = None
    pm10: Optional[float] = None

class AQIResponse(BaseModel):
    station: AQIStation
    pollutants: Dict[str, Optional[float]] = Field(
        default_factory=dict,
        description="Pollutants e.g. PM2.5, PM10, NO2, SO2, CO, O3 in ug/m3 (or mg/m3 for CO)"
    )
    hourly_forecast: List[HourlyAQIItem] = Field(default_factory=list)
    standard: str = "Indian National AQI"
    is_forecast: bool = False
    data_freshness_seconds: int = 0
