from pydantic import BaseModel, Field
from typing import List, Optional

class WeatherCurrent(BaseModel):
    temperature_c: float
    humidity_percent: int
    wind_speed_kmh: float
    wind_direction_deg: float
    precipitation_mm: float
    weather_code: int
    description: str
    timestamp: str

class HourlyWeatherItem(BaseModel):
    time: str
    temperature_c: float
    humidity_percent: int
    wind_speed_kmh: float
    precipitation_probability: int
    weather_code: int
    description: str

class WeatherResponse(BaseModel):
    current: WeatherCurrent
    hourly: List[HourlyWeatherItem] = Field(default_factory=list)
    location_name: str
    latitude: float
    longitude: float
