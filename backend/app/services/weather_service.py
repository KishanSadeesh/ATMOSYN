import httpx
from datetime import datetime, timezone
from typing import Optional, List
from fastapi import HTTPException
from app.core.config import settings
from app.core.cache import TTLCache
from app.schemas.weather import (
    WeatherCurrent,
    HourlyWeatherItem,
    CurrentWeatherResponse,
    HourlyWeatherResponse
)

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

    def __init__(self):
        self._current_cache = TTLCache(ttl_seconds=settings.CACHE_TTL_SECONDS)
        self._hourly_cache = TTLCache(ttl_seconds=settings.CACHE_TTL_SECONDS)

    async def get_current_weather(
        self, lat: float, lon: float, location_name: str = "Selected Location"
    ) -> CurrentWeatherResponse:
        cache_key = f"wcurr:{round(lat, 2)}:{round(lon, 2)}"
        cached = self._current_cache.get(cache_key)
        if cached is not None:
            return cached

        params = {
            "latitude": lat,
            "longitude": lon,
            "current": "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m",
            "timezone": "auto"
        }
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(self.BASE_URL, params=params)
                resp.raise_for_status()
                data = resp.json()

            current = data.get("current", {})
            if not current:
                raise HTTPException(status_code=502, detail="Weather provider returned empty current data.")

            w_code = current.get("weather_code", 0)
            condition = WMO_WEATHER_CODES.get(w_code, "Partly cloudy")
            time_val = current.get("time", datetime.now(timezone.utc).isoformat())

            weather_curr = WeatherCurrent(
                temperature_c=float(current.get("temperature_2m", 0.0)),
                feels_like_c=float(current.get("apparent_temperature", current.get("temperature_2m", 0.0))),
                humidity_percent=int(current.get("relative_humidity_2m", 0)),
                wind_speed_kmh=float(current.get("wind_speed_10m", 0.0)),
                wind_direction_deg=float(current.get("wind_direction_10m", 0.0)),
                precipitation_mm=float(current.get("precipitation", 0.0)),
                weather_code=w_code,
                condition=condition,
                timestamp=time_val,
                kind="measured",
                source="Open-Meteo"
            )

            result = CurrentWeatherResponse(
                location_name=location_name,
                latitude=lat,
                longitude=lon,
                current=weather_curr
            )
            self._current_cache.set(cache_key, result)
            return result
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=502,
                detail=f"Failed to fetch current weather from Open-Meteo: {str(e)}"
            )

    async def get_hourly_weather(
        self, lat: float, lon: float, location_name: str = "Selected Location"
    ) -> HourlyWeatherResponse:
        cache_key = f"whourly:{round(lat, 2)}:{round(lon, 2)}"
        cached = self._hourly_cache.get(cache_key)
        if cached is not None:
            return cached

        params = {
            "latitude": lat,
            "longitude": lon,
            "hourly": "temperature_2m,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m,wind_direction_10m",
            "timezone": "auto",
            "forecast_days": 2
        }
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(self.BASE_URL, params=params)
                resp.raise_for_status()
                data = resp.json()

            hourly = data.get("hourly", {})
            times = hourly.get("time", [])
            temps = hourly.get("temperature_2m", [])
            humidities = hourly.get("relative_humidity_2m", [])
            precip_probs = hourly.get("precipitation_probability", [])
            w_codes = hourly.get("weather_code", [])
            wind_speeds = hourly.get("wind_speed_10m", [])
            wind_dirs = hourly.get("wind_direction_10m", [])

            now_iso_hour = datetime.now().strftime("%Y-%m-%dT%H:00")
            # Find starting index at or just after current hour
            start_idx = 0
            for idx, t in enumerate(times):
                if t >= now_iso_hour:
                    start_idx = idx
                    break

            hours_list: List[HourlyWeatherItem] = []
            end_idx = min(start_idx + 24, len(times))

            for i in range(start_idx, end_idx):
                wc = w_codes[i] if i < len(w_codes) else 0
                cond = WMO_WEATHER_CODES.get(wc, "Clear sky")
                hours_list.append(
                    HourlyWeatherItem(
                        time=times[i],
                        temperature_c=float(temps[i]) if i < len(temps) else 0.0,
                        humidity_percent=int(humidities[i]) if i < len(humidities) else 0,
                        wind_speed_kmh=float(wind_speeds[i]) if i < len(wind_speeds) else 0.0,
                        wind_direction_deg=float(wind_dirs[i]) if i < len(wind_dirs) else 0.0,
                        precipitation_probability=int(precip_probs[i]) if i < len(precip_probs) else 0,
                        weather_code=wc,
                        condition=cond,
                        kind="forecast",
                        source="Open-Meteo"
                    )
                )

            result = HourlyWeatherResponse(
                location_name=location_name,
                latitude=lat,
                longitude=lon,
                source="Open-Meteo",
                hours=hours_list
            )
            self._hourly_cache.set(cache_key, result)
            return result
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=502,
                detail=f"Failed to fetch hourly weather from Open-Meteo: {str(e)}"
            )

weather_service = WeatherService()
