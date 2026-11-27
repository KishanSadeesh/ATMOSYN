import httpx
from typing import Optional
from fastapi import HTTPException
from app.schemas.location import LocationResolveResponse

class LocationService:
    GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search"
    REVERSE_GEO_URL = "https://nominatim.openstreetmap.org/reverse"

    async def resolve(
        self,
        query: Optional[str] = None,
        lat: Optional[float] = None,
        lon: Optional[float] = None
    ) -> LocationResolveResponse:
        """
        Resolves location from either a search query or GPS coordinates.
        """
        if query and query.strip():
            return await self._resolve_from_query(query.strip())
        elif lat is not None and lon is not None:
            return await self._resolve_from_coordinates(lat, lon)
        else:
            raise HTTPException(
                status_code=400,
                detail="Either 'query' (city name) or both 'lat' and 'lon' coordinates must be provided."
            )

    async def _resolve_from_query(self, query: str) -> LocationResolveResponse:
        try:
            params = {
                "name": query,
                "count": 5,
                "language": "en",
                "format": "json"
            }
            async with httpx.AsyncClient(timeout=8.0) as client:
                resp = await client.get(self.GEOCODING_URL, params=params)
                resp.raise_for_status()
                data = resp.json()
                
            results = data.get("results", [])
            if not results:
                raise HTTPException(
                    status_code=404,
                    detail=f"Location '{query}' not found. Please check spelling or try another city."
                )

            top = results[0]
            name = top.get("name", query)
            state = top.get("admin1") or top.get("admin2")
            country = top.get("country", "")
            latitude = float(top.get("latitude"))
            longitude = float(top.get("longitude"))

            display_parts = [name]
            if state:
                display_parts.append(state)
            if country:
                display_parts.append(country)

            return LocationResolveResponse(
                name=name,
                state=state,
                country=country,
                latitude=latitude,
                longitude=longitude,
                resolved_from="query",
                display_name=", ".join(display_parts)
            )
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=502,
                detail=f"Geocoding service unavailable: {str(e)}"
            )

    async def _resolve_from_coordinates(self, lat: float, lon: float) -> LocationResolveResponse:
        if not (-90.0 <= lat <= 90.0) or not (-180.0 <= lon <= 180.0):
            raise HTTPException(
                status_code=400,
                detail=f"Invalid coordinates: lat={lat}, lon={lon}. Lat must be between -90 and 90, lon between -180 and 180."
            )

        headers = {"User-Agent": "UrbanAirGuardian/1.0 (urban-air-guardian@app.local)"}
        params = {
            "lat": lat,
            "lon": lon,
            "format": "json",
            "zoom": 14,
            "addressdetails": 1
        }
        try:
            async with httpx.AsyncClient(timeout=8.0, headers=headers) as client:
                resp = await client.get(self.REVERSE_GEO_URL, params=params)
                if resp.status_code == 200:
                    data = resp.json()
                    address = data.get("address", {})
                    name = (
                        address.get("city")
                        or address.get("town")
                        or address.get("suburb")
                        or address.get("village")
                        or address.get("county")
                        or f"{lat:.2f}, {lon:.2f}"
                    )
                    state = address.get("state")
                    country = address.get("country", "India")
                    display_name = data.get("display_name", f"{name}, {country}")
                    
                    return LocationResolveResponse(
                        name=name,
                        state=state,
                        country=country,
                        latitude=lat,
                        longitude=lon,
                        resolved_from="coordinates",
                        display_name=display_name
                    )

            # Fallback if reverse geocode response wasn't 200
            return LocationResolveResponse(
                name=f"{lat:.2f}, {lon:.2f}",
                state=None,
                country="",
                latitude=lat,
                longitude=lon,
                resolved_from="coordinates",
                display_name=f"Coordinates ({lat:.4f}, {lon:.4f})"
            )
        except Exception as e:
            # Fallback to coordinate representation instead of crashing
            return LocationResolveResponse(
                name=f"{lat:.2f}, {lon:.2f}",
                state=None,
                country="",
                latitude=lat,
                longitude=lon,
                resolved_from="coordinates",
                display_name=f"Coordinates ({lat:.4f}, {lon:.4f})"
            )

location_service = LocationService()
