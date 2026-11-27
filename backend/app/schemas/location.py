from pydantic import BaseModel, Field
from typing import Optional

class LocationResolveResponse(BaseModel):
    name: str = Field(..., description="Resolved city or locality name")
    state: Optional[str] = Field(None, description="State or administrative region")
    country: str = Field(..., description="Country name")
    latitude: float = Field(..., description="Latitude coordinate")
    longitude: float = Field(..., description="Longitude coordinate")
    resolved_from: str = Field(..., description="'query' for city search, 'coordinates' for reverse geocode")
    display_name: Optional[str] = Field(None, description="Full formatted address string")
