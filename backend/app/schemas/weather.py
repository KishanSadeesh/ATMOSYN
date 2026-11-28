from pydantic import BaseModel, Field
from typing import List, Optional

class WeatherCurrent(BaseModel):
    temperature_c: float = Field(..., description="Current temperature in Celsius")
    feels_like_c: Optional[float] = Field(None, description="Apparent temperature in Celsius")
    humidity_percent: int = Field(..., description="Relative humidity percentage")
    wind_speed_kmh: float = Field(..., description="Wind speed in km/h")
    wind_direction_deg: float = Field(..., description="Wind direction in degrees")
    precipitation_mm: float = Field(..., description="Precipitation in mm")
    weather_code: int = Field(..., description="WMO weather code")
    condition: str = Field(..., description="Human-readable weather description")
    timestamp: str = Field(..., description="Observation timestamp in ISO format")
    kind: str = Field("measured", description="'measured'")
    source: str = Field("Open-Meteo", description="Data provider")

class HourlyWeatherItem(BaseModel):
    time: str = Field(..., description="ISO timestamp for the forecast hour")
    temperature_c: float = Field(..., description="Temperature in Celsius")
    humidity_percent: int = Field(..., description="Relative humidity percentage")
    wind_speed_kmh: float = Field(..., description="Wind speed in km/h")
    wind_direction_deg: float = Field(0.0, description="Wind direction in degrees")
    precipitation_probability: int = Field(..., description="Precipitation probability (0-100%)")
    weather_code: int = Field(..., description="WMO weather code")
    condition: str = Field(..., description="Weather description")
    kind: str = Field("forecast", description="'forecast'")
    source: str = Field("Open-Meteo", description="Data provider")

class CurrentWeatherResponse(BaseModel):
    location_name: str = Field(..., description="Location name")
    latitude: float = Field(..., description="Latitude")
    longitude: float = Field(..., description="Longitude")
    current: WeatherCurrent = Field(..., description="Current weather metrics")
    is_winter: bool = Field(False, description="Whether winter mode is active")

class HourlyWeatherResponse(BaseModel):
    location_name: str = Field(..., description="Location name")
    latitude: float = Field(..., description="Latitude")
    longitude: float = Field(..., description="Longitude")
    source: str = Field("Open-Meteo", description="Data provider")
    hours: List[HourlyWeatherItem] = Field(default_factory=list, description="Next 24 hours of weather forecasts")

# Alias for legacy compatibility
WeatherResponse = CurrentWeatherResponse

