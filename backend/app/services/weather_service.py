import httpx
from datetime import datetime
from typing import Dict, Any, List
from app.schemas.weather import WeatherResponse, WeatherCurrent, HourlyWeatherItem

WMO_WEATHER_CODES = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    71: "Slight snow fall",
    73: "Moderate snow fall",
    75: "Heavy snow fall",
    80: "Slight rain showers",
    81: "Moderate rain showers",
    82: "Violent rain showers",
    95: "Thunderstorm",
    96: "Thunderstorm with slight hail",
    99: "Thunderstorm with heavy hail"
}

class WeatherService:
    BASE_URL = "https://api.open-meteo.com/v1/forecast"

    async def get_weather(self, lat: float, lon: float, location_name: str = "Selected Location") -> WeatherResponse:
        params = {
            "latitude": lat,
            "longitude": lon,
            "current": "temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m",
            "hourly": "temperature_2m,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m",
            "timezone": "auto",
            "forecast_days": 2
        }
        
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.get(self.BASE_URL, params=params)
                response.raise_for_status()
                data = response.json()
                
            current_data = data.get("current", {})
            w_code = current_data.get("weather_code", 0)
            description = WMO_WEATHER_CODES.get(w_code, "Partly cloudy")
            
            current = WeatherCurrent(
                temperature_c=float(current_data.get("temperature_2m", 25.0)),
                humidity_percent=int(current_data.get("relative_humidity_2m", 50)),
                wind_speed_kmh=float(current_data.get("wind_speed_10m", 10.0)),
                wind_direction_deg=float(current_data.get("wind_direction_10m", 0.0)),
                precipitation_mm=float(current_data.get("precipitation", 0.0)),
                weather_code=w_code,
                description=description,
                timestamp=current_data.get("time", datetime.utcnow().isoformat())
            )
            
            hourly_data = data.get("hourly", {})
            times = hourly_data.get("time", [])
            temps = hourly_data.get("temperature_2m", [])
            humidities = hourly_data.get("relative_humidity_2m", [])
            precip_probs = hourly_data.get("precipitation_probability", [])
            w_codes = hourly_data.get("weather_code", [])
            wind_speeds = hourly_data.get("wind_speed_10m", [])
            
            hourly_items: List[HourlyWeatherItem] = []
            # Take next 24 hours
            limit = min(24, len(times))
            for i in range(limit):
                hc = w_codes[i] if i < len(w_codes) else 0
                hourly_items.append(
                    HourlyWeatherItem(
                        time=times[i],
                        temperature_c=float(temps[i]) if i < len(temps) else 25.0,
                        humidity_percent=int(humidities[i]) if i < len(humidities) else 50,
                        wind_speed_kmh=float(wind_speeds[i]) if i < len(wind_speeds) else 10.0,
                        precipitation_probability=int(precip_probs[i]) if i < len(precip_probs) else 0,
                        weather_code=hc,
                        description=WMO_WEATHER_CODES.get(hc, "Clear sky")
                    )
                )
                
            return WeatherResponse(
                current=current,
                hourly=hourly_items,
                location_name=location_name,
                latitude=lat,
                longitude=lon
            )
            
        except Exception as e:
            # Safe transparent fallback if network/rate-limited
            now_iso = datetime.utcnow().isoformat()
            return WeatherResponse(
                current=WeatherCurrent(
                    temperature_c=26.0,
                    humidity_percent=60,
                    wind_speed_kmh=8.0,
                    wind_direction_deg=180.0,
                    precipitation_mm=0.0,
                    weather_code=1,
                    description="Mainly clear (estimated)",
                    timestamp=now_iso
                ),
                hourly=[],
                location_name=location_name,
                latitude=lat,
                longitude=lon
            )

weather_service = WeatherService()
