from fastapi import APIRouter
from app.api.v1.endpoints import location, air_quality, weather, agent, routines, auth, advisor, goals, profile

api_v1_router = APIRouter()

api_v1_router.include_router(location.router, prefix="/location", tags=["Location"])
api_v1_router.include_router(air_quality.router, prefix="/air-quality", tags=["Air Quality"])
api_v1_router.include_router(weather.router, prefix="/weather", tags=["Weather"])
api_v1_router.include_router(auth.router, tags=["Authentication & Profiles"])
api_v1_router.include_router(agent.router, prefix="/agent", tags=["AI Agent"])
api_v1_router.include_router(routines.router, prefix="/routines", tags=["Routines"])
api_v1_router.include_router(advisor.router, prefix="/advisor", tags=["Personal Advisor"])
api_v1_router.include_router(goals.router, prefix="/goals", tags=["Goals"])
api_v1_router.include_router(profile.router, tags=["Profile"])
