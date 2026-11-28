import httpx
from datetime import datetime, timezone
from typing import Optional, Dict, Any, Tuple, List
from fastapi import HTTPException
from app.core.config import settings
from app.core.cache import TTLCache
from app.schemas.aqi import CurrentAQIResponse, HourlyAQIItem, HourlyAQIResponse

def get_indian_aqi_category(aqi: int) -> str:
    """Official CPCB Indian National Air Quality Index Categories"""
    if aqi <= 50:
        return "Good"
    elif aqi <= 100:
        return "Satisfactory"
    elif aqi <= 200:
        return "Moderate"
    elif aqi <= 300:
        return "Poor"
    elif aqi <= 400:
        return "Very Poor"
    else:
        return "Severe"

def get_meter_band(aqi: int) -> str:
    """Display meter bands defined in decisions.md"""
    if aqi <= 100:
        return "Low"
    elif aqi <= 200:
        return "Moderate"
    else:
        return "High"

def calculate_sub_index(conc: float, breakpoints: List[Tuple[float, float, int, int]]) -> Optional[int]:
    """
    Computes linear sub-index for a single pollutant based on CPCB concentration breakpoints.
    Formula: I = I_low + ((I_high - I_low) / (B_high - B_low)) * (conc - B_low)
    """
    if conc < 0:
        return None
    for b_low, b_high, i_low, i_high in breakpoints:
        if b_low <= conc <= b_high:
            sub = i_low + ((i_high - i_low) / (b_high - b_low)) * (conc - b_low)
            return round(sub)
    # If above maximum defined breakpoint, clamp to maximum or scale
    last = breakpoints[-1]
    if conc > last[1]:
        return min(500, round(last[3] + (conc - last[1]) * 0.5))
    return None

# Official CPCB Breakpoints: (B_low, B_high, I_low, I_high)
BREAKPOINTS_PM25 = [
    (0.0, 30.0, 0, 50),
    (30.1, 60.0, 51, 100),
    (60.1, 90.0, 101, 200),
    (90.1, 120.0, 201, 300),
    (120.1, 250.0, 301, 400),
    (250.1, 500.0, 401, 500)
]

BREAKPOINTS_PM10 = [
    (0.0, 50.0, 0, 50),
    (50.1, 100.0, 51, 100),
    (100.1, 250.0, 101, 200),
    (250.1, 350.0, 201, 300),
    (350.1, 430.0, 301, 400),
    (430.1, 600.0, 401, 500)
]

BREAKPOINTS_NO2 = [
    (0.0, 40.0, 0, 50),
    (40.1, 80.0, 51, 100),
    (80.1, 180.0, 101, 200),
    (180.1, 280.0, 201, 300),
    (280.1, 400.0, 301, 400),
    (400.1, 500.0, 401, 500)
]

BREAKPOINTS_SO2 = [
    (0.0, 40.0, 0, 50),
    (40.1, 80.0, 51, 100),
    (80.1, 380.0, 101, 200),
    (380.1, 800.0, 201, 300),
    (800.1, 1600.0, 301, 400),
    (1600.1, 2000.0, 401, 500)
]

# CO breakpoints in mg/m3
BREAKPOINTS_CO = [
    (0.0, 1.0, 0, 50),
    (1.01, 2.0, 51, 100),
    (2.01, 10.0, 101, 200),
    (10.01, 17.0, 201, 300),
    (17.01, 34.0, 301, 400),
    (34.01, 50.0, 401, 500)
]

# O3 breakpoints in ug/m3
BREAKPOINTS_O3 = [
    (0.0, 50.0, 0, 50),
    (50.1, 100.0, 51, 100),
    (100.1, 168.0, 101, 200),
    (168.1, 208.0, 201, 300),
    (208.1, 748.0, 301, 400),
    (748.1, 1000.0, 401, 500)
]

def calculate_indian_naqi(pollutants: Dict[str, Optional[float]]) -> Tuple[int, str]:
    """
    Computes overall Indian NAQI and identifies the dominant pollutant.
    Requires at least one particulate matter (PM2.5 or PM10) for a reliable index.
    """
    sub_indices: Dict[str, int] = {}

    pm25 = pollutants.get("pm25")
    if pm25 is not None:
        idx = calculate_sub_index(pm25, BREAKPOINTS_PM25)
        if idx is not None:
            sub_indices["PM2.5"] = idx

    pm10 = pollutants.get("pm10")
    if pm10 is not None:
        idx = calculate_sub_index(pm10, BREAKPOINTS_PM10)
        if idx is not None:
            sub_indices["PM10"] = idx

    no2 = pollutants.get("no2")
    if no2 is not None:
        idx = calculate_sub_index(no2, BREAKPOINTS_NO2)
        if idx is not None:
            sub_indices["NO2"] = idx

    so2 = pollutants.get("so2")
    if so2 is not None:
        idx = calculate_sub_index(so2, BREAKPOINTS_SO2)
        if idx is not None:
            sub_indices["SO2"] = idx

    co = pollutants.get("co")
    if co is not None:
        # If CO is in ug/m3 (e.g. from Open-Meteo), convert to mg/m3
        co_mg = co / 1000.0 if co > 100 else co
        idx = calculate_sub_index(co_mg, BREAKPOINTS_CO)
        if idx is not None:
            sub_indices["CO"] = idx

    o3 = pollutants.get("o3")
    if o3 is not None:
        idx = calculate_sub_index(o3, BREAKPOINTS_O3)
        if idx is not None:
            sub_indices["O3"] = idx

    if not sub_indices:
        return 0, "Unavailable"

    dominant = max(sub_indices, key=sub_indices.get)
    max_aqi = min(500, max(sub_indices.values()))
    return max_aqi, dominant

class AQIService:
    OPEN_METEO_AQ_URL = "https://air-quality-api.open-meteo.com/v1/air-quality"
    CPCB_OGD_URL = "https://api.data.gov.in/resource/3b0139f1-b767-4d92-9a4f-c42fb568ec34"
    OPENAQ_URL = "https://api.openaq.org/v3/locations"

    def __init__(self):
        self._current_cache = TTLCache(ttl_seconds=settings.CACHE_TTL_SECONDS)
        self._hourly_cache = TTLCache(ttl_seconds=settings.CACHE_TTL_SECONDS)

    async def get_current_aqi(
        self, lat: float, lon: float, city: Optional[str] = None
    ) -> CurrentAQIResponse:
        """
        Retrieves real current AQI:
        1. CPCB / Data.gov.in (if DATA_GOV_IN_API_KEY is configured)
        2. OpenAQ v3 (if OPENAQ_API_KEY is configured)
        3. Open-Meteo real-time atmospheric observation (converted to Indian NAQI)
        """
        cache_key = f"curr:{round(lat, 2)}:{round(lon, 2)}:{(city or '').lower().strip()}"
        cached = self._current_cache.get(cache_key)
        if cached is not None:
            return cached

        result: Optional[CurrentAQIResponse] = None
        # 1. Try CPCB if API key is configured
        if settings.DATA_GOV_IN_API_KEY and city:
            result = await self._fetch_cpcb(city, lat, lon)

        # 2. Try OpenAQ if API key is configured
        if result is None and settings.OPENAQ_API_KEY:
            result = await self._fetch_openaq(lat, lon, city)

        # 3. Open-Meteo current air quality (available globally with no key required)
        if result is None:
            result = await self._fetch_open_meteo_current(lat, lon, city)

        self._current_cache.set(cache_key, result)
        return result

    async def get_hourly_aqi(
        self, lat: float, lon: float, location_name: str = "Selected Location"
    ) -> HourlyAQIResponse:
        """
        Retrieves next 24 hours of modeled air quality from Open-Meteo,
        converts each hour to the Indian National AQI standard,
        and assigns meter band (Low, Moderate, High) and kind: 'forecast'.
        """
        cache_key = f"hourly:{round(lat, 2)}:{round(lon, 2)}"
        cached = self._hourly_cache.get(cache_key)
        if cached is not None:
            return cached
        params = {
            "latitude": lat,
            "longitude": lon,
            "hourly": "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone",
            "timezone": "auto",
            "forecast_days": 2
        }
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(self.OPEN_METEO_AQ_URL, params=params)
                resp.raise_for_status()
                data = resp.json()

            hourly = data.get("hourly", {})
            times = hourly.get("time", [])
            pm10_list = hourly.get("pm10", [])
            pm25_list = hourly.get("pm2_5", [])
            co_list = hourly.get("carbon_monoxide", [])
            no2_list = hourly.get("nitrogen_dioxide", [])
            so2_list = hourly.get("sulphur_dioxide", [])
            o3_list = hourly.get("ozone", [])

            if not times:
                raise HTTPException(
                    status_code=502,
                    detail="Hourly air quality data unavailable from Open-Meteo."
                )

            now_iso_hour = datetime.now().strftime("%Y-%m-%dT%H:00")
            start_idx = 0
            for idx, t in enumerate(times):
                if t >= now_iso_hour:
                    start_idx = idx
                    break

            hours: List[HourlyAQIItem] = []
            end_idx = min(start_idx + 24, len(times))

            for i in range(start_idx, end_idx):
                pollutants = {
                    "pm25": float(pm25_list[i]) if i < len(pm25_list) and pm25_list[i] is not None else None,
                    "pm10": float(pm10_list[i]) if i < len(pm10_list) and pm10_list[i] is not None else None,
                    "co": float(co_list[i]) if i < len(co_list) and co_list[i] is not None else None,
                    "no2": float(no2_list[i]) if i < len(no2_list) and no2_list[i] is not None else None,
                    "so2": float(so2_list[i]) if i < len(so2_list) and so2_list[i] is not None else None,
                    "o3": float(o3_list[i]) if i < len(o3_list) and o3_list[i] is not None else None,
                }
                aqi_val, _ = calculate_indian_naqi(pollutants)
                category = get_indian_aqi_category(aqi_val)
                band = get_meter_band(aqi_val)

                hours.append(
                    HourlyAQIItem(
                        time=times[i],
                        aqi=aqi_val,
                        standard="Indian NAQI",
                        category=category,
                        band=band,
                        pm25=pollutants["pm25"],
                        pm10=pollutants["pm10"],
                        units="ug/m3",
                        kind="forecast",
                        source="Open-Meteo Air Quality API"
                    )
                )

            result = HourlyAQIResponse(
                location_name=location_name,
                latitude=lat,
                longitude=lon,
                standard="Indian NAQI",
                kind="forecast",
                source="Open-Meteo Air Quality API",
                hours=hours
            )
            self._hourly_cache.set(cache_key, result)
            return result
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=502,
                detail=f"Failed to fetch hourly AQI forecast: {str(e)}"
            )

    async def _fetch_cpcb(self, city: str, lat: float, lon: float) -> Optional[CurrentAQIResponse]:
        try:
            params = {
                "api-key": settings.DATA_GOV_IN_API_KEY,
                "format": "json",
                "filters[city]": city,
                "limit": 50
            }
            async with httpx.AsyncClient(timeout=4.0) as client:
                res = await client.get(self.CPCB_OGD_URL, params=params)
                if res.status_code != 200:
                    return None
                records = res.json().get("records", [])
                if not records:
                    return None

                # data.gov.in returns one row per pollutant per station; group by first valid station
                pollutant_map = {
                    "PM2.5": "pm25",
                    "PM10": "pm10",
                    "NO2": "no2",
                    "SO2": "so2",
                    "CO": "co",
                    "OZONE": "o3",
                    "O3": "o3",
                }
                station_name = records[0].get("station") or f"{city} CPCB Station"
                timestamp = records[0].get("last_update") or datetime.now(timezone.utc).isoformat()
                pollutants: Dict[str, Optional[float]] = {}

                for rec in records:
                    if rec.get("station") != station_name:
                        continue
                    pid = str(rec.get("pollutant_id", "")).upper().strip()
                    mapped_key = pollutant_map.get(pid)
                    raw_val = rec.get("pollutant_avg") or rec.get("avg_value")
                    if mapped_key and raw_val is not None and str(raw_val).upper() != "NA":
                        try:
                            pollutants[mapped_key] = float(raw_val)
                        except (ValueError, TypeError):
                            pass

                if not pollutants:
                    return None

                aqi_val, dominant = calculate_indian_naqi(pollutants)
                if aqi_val == 0 and dominant == "Unavailable":
                    return None

                return CurrentAQIResponse(
                    aqi=aqi_val,
                    category=get_indian_aqi_category(aqi_val),
                    band=get_meter_band(aqi_val),
                    standard="Indian NAQI",
                    station=station_name,
                    city=city,
                    latitude=lat,
                    longitude=lon,
                    timestamp=timestamp,
                    kind="measured",
                    source="CPCB / data.gov.in",
                    units="ug/m3",
                    dominant_pollutant=dominant,
                    pollutants=pollutants,
                )
        except Exception:
            return None

    async def _fetch_openaq(self, lat: float, lon: float, city: Optional[str]) -> Optional[CurrentAQIResponse]:
        try:
            headers = {"X-API-Key": settings.OPENAQ_API_KEY}
            params = {
                "coordinates": f"{lat},{lon}",
                "radius": 25000,
                "limit": 5
            }
            async with httpx.AsyncClient(timeout=8.0, headers=headers) as client:
                res = await client.get(self.OPENAQ_URL, params=params)
                if res.status_code != 200:
                    return None

                locations = res.json().get("results", [])
                for station_data in locations:
                    loc_id = station_data.get("id")
                    if not loc_id:
                        continue

                    station_name = station_data.get("name") or f"{city or 'Regional'} Station"
                    sensor_map: Dict[int, str] = {}
                    for s in station_data.get("sensors", []):
                        sid = s.get("id")
                        pname = (s.get("parameter") or {}).get("name", "").lower()
                        if sid and pname in ["pm25", "pm10", "no2", "so2", "co", "o3"]:
                            sensor_map[int(sid)] = pname

                    if not sensor_map:
                        continue

                    latest_res = await client.get(f"{self.OPENAQ_URL}/{loc_id}/latest")
                    if latest_res.status_code != 200:
                        continue

                    pollutants: Dict[str, Optional[float]] = {}
                    latest_timestamp: Optional[str] = None
                    for item in latest_res.json().get("results", []):
                        sid = item.get("sensorsId")
                        val = item.get("value")
                        if sid in sensor_map and val is not None:
                            pollutants[sensor_map[sid]] = float(val)
                            dt = item.get("datetime") or {}
                            ts = dt.get("utc") or dt.get("local")
                            if ts and (latest_timestamp is None or ts > latest_timestamp):
                                latest_timestamp = ts

                    if pollutants:
                        # Skip decommissioned/stale stations older than 48 hours
                        if latest_timestamp:
                            try:
                                ts_dt = datetime.fromisoformat(latest_timestamp.replace("Z", "+00:00"))
                                if (datetime.now(timezone.utc) - ts_dt).total_seconds() > 48 * 3600:
                                    continue
                            except Exception:
                                pass
                        aqi_val, dominant = calculate_indian_naqi(pollutants)
                        if aqi_val == 0 and dominant == "Unavailable":
                            continue
                        return CurrentAQIResponse(
                            aqi=aqi_val,
                            category=get_indian_aqi_category(aqi_val),
                            band=get_meter_band(aqi_val),
                            standard="Indian NAQI",
                            station=station_name,
                            city=city,
                            latitude=lat,
                            longitude=lon,
                            timestamp=latest_timestamp or datetime.now(timezone.utc).isoformat(),
                            kind="measured",
                            source="OpenAQ v3",
                            units="ug/m3",
                            dominant_pollutant=dominant,
                            pollutants=pollutants
                        )
        except Exception:
            return None
        return None

    async def _fetch_open_meteo_current(
        self, lat: float, lon: float, city: Optional[str]
    ) -> CurrentAQIResponse:
        params = {
            "latitude": lat,
            "longitude": lon,
            "current": "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone",
            "timezone": "auto"
        }
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(self.OPEN_METEO_AQ_URL, params=params)
                resp.raise_for_status()
                data = resp.json()

            curr = data.get("current", {})
            if not curr:
                raise HTTPException(status_code=502, detail="Empty current air quality returned from provider.")

            pollutants = {
                "pm25": float(curr.get("pm2_5")) if curr.get("pm2_5") is not None else None,
                "pm10": float(curr.get("pm10")) if curr.get("pm10") is not None else None,
                "co": float(curr.get("carbon_monoxide")) if curr.get("carbon_monoxide") is not None else None,
                "no2": float(curr.get("nitrogen_dioxide")) if curr.get("nitrogen_dioxide") is not None else None,
                "so2": float(curr.get("sulphur_dioxide")) if curr.get("sulphur_dioxide") is not None else None,
                "o3": float(curr.get("ozone")) if curr.get("ozone") is not None else None,
            }

            aqi_val, dominant = calculate_indian_naqi(pollutants)
            category = get_indian_aqi_category(aqi_val)
            band = get_meter_band(aqi_val)
            time_val = curr.get("time", datetime.now(timezone.utc).isoformat())

            station_name = f"{city or 'Regional'} Atmospheric Reference"
            return CurrentAQIResponse(
                aqi=aqi_val,
                category=category,
                band=band,
                standard="Indian NAQI",
                station=station_name,
                city=city,
                latitude=lat,
                longitude=lon,
                timestamp=time_val,
                kind="measured",
                source="Open-Meteo Atmospheric Observation",
                units="ug/m3",
                dominant_pollutant=dominant,
                pollutants=pollutants
            )
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=502,
                detail=f"Air quality service unavailable: {str(e)}"
            )

aqi_service = AQIService()
