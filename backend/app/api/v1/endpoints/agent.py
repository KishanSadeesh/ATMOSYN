from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, Dict, Any
from app.schemas.questionnaire import QuestionnaireSubmission
from app.schemas.routine import RoutineResponse
from app.services.aqi_service import aqi_service
from app.services.weather_service import weather_service
from app.services.routine_store import routine_store
from app.agents.routine_generator import routine_generator
from app.agents.chat_assistant import chat_assistant

router = APIRouter()

class ChatRequest(BaseModel):
    query: str
    context: Optional[Dict[str, Any]] = None

class ChatResponse(BaseModel):
    answer: str

@router.post("/generate-routine", response_model=RoutineResponse)
async def generate_routine(submission: QuestionnaireSubmission):
    """
    Submits activity questionnaire, retrieves live environmental context,
    synthesizes a personalized routine via the AI Agent, and persists it.
    """
    try:
        # Retrieve live environmental data concurrently
        lat = submission.location.latitude
        lon = submission.location.longitude
        station_id = submission.location.station_id

        aqi_data = await aqi_service.get_air_quality(lat=lat, lon=lon, station_id=station_id)
        weather_data = await weather_service.get_weather(lat=lat, lon=lon, location_name=submission.location.location_name)

        # Generate routine using AI agent
        routine = await routine_generator.generate_routine(
            submission=submission,
            aqi_data=aqi_data,
            weather_data=weather_data
        )

        # Persist routine
        routine_store.save_routine(routine)
        return routine

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Routine generation failed: {str(e)}"
        )

@router.post("/chat", response_model=ChatResponse)
async def chat_with_assistant(req: ChatRequest):
    """
    Interactive environmental chat assistant.
    """
    try:
        ans = await chat_assistant.answer_question(query=req.query, context=req.context)
        return ChatResponse(answer=ans)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Chat assistant error: {str(e)}")
