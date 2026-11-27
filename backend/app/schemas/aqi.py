from pydantic import BaseModel, Field
from typing import Optional, Dict, List

class CurrentAQIResponse(BaseModel):
    aqi: int = Field(..., description="Indian National Air Quality Index value (0-500)")
    category: str = Field(..., description="CPCB category: Good, Satisfactory, Moderate, Poor, Very Poor, Severe")
    band: str = Field(..., description="Display meter band: Low, Moderate, High")
    standard: str = Field("Indian NAQI", description="AQI calculation standard")
    station: str = Field(..., description="Monitoring station name or reference location")
    city: Optional[str] = Field(None, description="City name")
    latitude: float = Field(..., description="Station or reference latitude")
    longitude: float = Field(..., description="Station or reference longitude")
    timestamp: str = Field(..., description="Observation timestamp in ISO format")
    kind: str = Field("measured", description="'measured' for real station data, 'forecast' for modeled")
    source: str = Field(..., description="Data provider (e.g., CPCB / data.gov.in, OpenAQ, Open-Meteo)")
    units: str = Field("ug/m3", description="Pollutant measurement unit")
    dominant_pollutant: Optional[str] = Field(None, description="Pollutant driving the AQI score")
    pollutants: Dict[str, Optional[float]] = Field(
        default_factory=dict,
        description="Key pollutant levels (pm25, pm10, no2, so2, co, o3)"
    )

class HourlyAQIItem(BaseModel):
    time: str = Field(..., description="ISO timestamp for the forecast hour")
    aqi: int = Field(..., description="Estimated Indian NAQI value")
    standard: str = Field("Indian NAQI", description="AQI standard used")
    category: str = Field(..., description="Good, Satisfactory, Moderate, Poor, Very Poor, Severe")
    band: str = Field(..., description="Meter band: Low, Moderate, High")
    pm25: Optional[float] = Field(None, description="PM2.5 concentration in ug/m3")
    pm10: Optional[float] = Field(None, description="PM10 concentration in ug/m3")
    units: str = Field("ug/m3", description="Measurement units")
    kind: str = Field("forecast", description="Always 'forecast' for hourly predictions")
    source: str = Field("Open-Meteo Air Quality API", description="Source of the forecast data")

class HourlyAQIResponse(BaseModel):
    location_name: str = Field(..., description="Location or city name")
    latitude: float = Field(..., description="Latitude")
    longitude: float = Field(..., description="Longitude")
    standard: str = Field("Indian NAQI", description="Standard applied across all hours")
    kind: str = Field("forecast", description="'forecast'")
    source: str = Field("Open-Meteo Air Quality API", description="Data source")
    hours: List[HourlyAQIItem] = Field(default_factory=list, description="Next 24 hours of AQI forecasts")

# Alias for legacy compatibility
AQIResponse = CurrentAQIResponse

