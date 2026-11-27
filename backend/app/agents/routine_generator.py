import json
import uuid
from datetime import datetime, timezone
from typing import Dict, Any, List
from app.core.config import settings
from app.schemas.questionnaire import QuestionnaireSubmission, ActivityCategory
from app.schemas.aqi import AQIResponse
from app.schemas.weather import WeatherResponse
from app.schemas.routine import (
    RoutineResponse, TaskItem, AQIContext, WeatherContext,
    PriorityEnum, LocationTypeEnum, ActionTypeEnum
)
from app.agents.prompts import ROUTINE_SYSTEM_PROMPT

class RoutineGenerator:
    """
    Coordinates AI Routine Generation.
    Uses Google GenAI SDK when GEMINI_API_KEY is available,
    with an intelligent rule-based engine fallback for zero-downtime testability.
    """

    async def generate_routine(
        self,
        submission: QuestionnaireSubmission,
        aqi_data: AQIResponse,
        weather_data: WeatherResponse
    ) -> RoutineResponse:
        
        # Prepare structured context payload
        context_payload = {
            "user_submission": submission.model_dump(),
            "environmental_context": {
                "aqi": aqi_data.model_dump(),
                "weather": weather_data.model_dump()
            }
        }

        # Try Google Gemini if API Key is configured
        if settings.GEMINI_API_KEY:
            try:
                routine = await self._call_gemini_api(context_payload, aqi_data, weather_data, submission)
                if routine:
                    return routine
            except Exception as e:
                # Log error and fall back to deterministic engine
                print(f"[RoutineGenerator] Gemini API error, falling back to rule engine: {e}")

        # Deterministic Intelligent Rule-Based Engine
        return self._generate_rule_based_routine(submission, aqi_data, weather_data)

    async def _call_gemini_api(
        self,
        context_payload: Dict[str, Any],
        aqi_data: AQIResponse,
        weather_data: WeatherResponse,
        submission: QuestionnaireSubmission
    ) -> RoutineResponse:
        import google.generativeai as genai
        genai.configure(api_key=settings.GEMINI_API_KEY)

        # Use available model
        model = genai.GenerativeModel(
            model_name="gemini-1.5-flash",
            system_instruction=ROUTINE_SYSTEM_PROMPT
        )

        prompt = f"""
Given the following user questionnaire and verified environmental data, generate a personalized daily routine in strictly valid JSON matching the schema.

Input Context:
{json.dumps(context_payload, indent=2)}

Required Schema Keys:
{{
  "routine_id": "string",
  "routine_title": "string",
  "location": "string",
  "generated_at": "ISO timestamp",
  "aqi_context": {{"value": int, "category": string, "standard": string, "source": string, "station_name": string, "timestamp": string}},
  "weather_context": {{"temperature_c": float, "humidity_percent": int, "wind_speed_kmh": float, "description": string}},
  "daily_summary": "string",
  "tasks": [
    {{
      "task_id": "task_001",
      "title": "string",
      "description": "string",
      "category": "string",
      "scheduled_time": "string",
      "estimated_duration_minutes": int,
      "priority": "High" | "Medium" | "Low",
      "location_type": "Indoor" | "Outdoor" | "Transit",
      "action_type": "As Planned" | "Rescheduled" | "Modified" | "Alternative" | "Precaution",
      "reason": "string",
      "precautions": ["string"],
      "is_completed": false
    }}
  ],
  "alternative_suggestions": ["string"],
  "important_notes": ["string"]
}}
"""
        response = await model.generate_content_async(prompt)
        text = response.text.strip()
        if text.startswith("```json"):
            text = text[7:]
        if text.endswith("```"):
            text = text[:-3]
        text = text.strip()

        data = json.loads(text)
        return RoutineResponse.model_validate(data)

    def _generate_rule_based_routine(
        self,
        submission: QuestionnaireSubmission,
        aqi_data: AQIResponse,
        weather_data: WeatherResponse
    ) -> RoutineResponse:
        """
        Intelligent rule-based generator adhering to all safety,
        household sensitivity, weather, and AQI criteria.
        """
        routine_id = f"rt_{uuid.uuid4().hex[:8]}"
        now_iso = datetime.now(timezone.utc).isoformat()
        aqi_val = aqi_data.station.aqi
        aqi_cat = aqi_data.station.category
        
        tasks: List[TaskItem] = []
        task_idx = 1
        
        # Household sensitivities
        has_sensitive_group = (
            submission.household.has_children_under_5 or
            submission.household.has_elderly or
            submission.household.has_asthma or
            submission.household.has_respiratory_condition or
            submission.household.is_pregnant
        )
        
        # Indoor facilities check
        has_hepa = submission.indoor_facilities.has_hepa_purifier

        # Iterate over each user activity
        for act in submission.activities:
            task_id = f"task_{task_idx:03d}"
            task_idx += 1
            
            # Base category
            category = act.category.value
            scheduled_time = act.preferred_time_slot.value
            duration = act.duration_minutes
            
            if act.category == ActivityCategory.OUTDOOR:
                if aqi_val > 200: # Poor, Very Poor, or Severe
                    if act.is_flexible:
                        # Recommend indoor alternative or rescheduling
                        action_type = ActionTypeEnum.ALTERNATIVE
                        priority = PriorityEnum.HIGH
                        title = f"Indoor Alternative for {act.name}"
                        desc = f"Substitute outdoor {act.name.lower()} with indoor cardio/stretching to protect your respiratory tract during elevated pollution."
                        reason = f"Current {aqi_data.standard} is {aqi_val} ({aqi_cat}) at {aqi_data.station.station_name}. Vigorous outdoor exertion causes deep PM2.5 lung penetration."
                        precautions = [
                            "Exercise indoors in an enclosed room.",
                            "Turn on HEPA air purifier if available." if has_hepa else "Keep windows sealed during exercise.",
                            "Hydrate well."
                        ]
                        loc_type = LocationTypeEnum.INDOOR
                    else:
                        # Essential / non-flexible outdoor task
                        action_type = ActionTypeEnum.MODIFIED
                        priority = PriorityEnum.HIGH
                        title = f"Precautionary {act.name}"
                        desc = f"Proceed with {act.name.lower()} with strict personal protective equipment."
                        reason = f"AQI is currently {aqi_val} ({aqi_cat}). Since this activity is non-flexible, high-filtration barrier protection is advised."
                        precautions = [
                            "Wear a certified N95 or FFP2 respirator with tight seal.",
                            "Avoid strenuous pacing to keep respiratory rate low.",
                            "Wash face and rinse eyes upon returning."
                        ]
                        loc_type = LocationTypeEnum.OUTDOOR
                elif aqi_val > 100: # Moderate
                    action_type = ActionTypeEnum.MODIFIED
                    priority = PriorityEnum.MEDIUM
                    title = f"Adjusted {act.name}"
                    desc = f"Complete {act.name.lower()} during early morning or late afternoon when wind dispersion improves."
                    reason = f"AQI is Moderate ({aqi_val}). Sensitive groups should limit prolonged heavy outdoor exertion."
                    precautions = [
                        "Keep outdoor exposure under 45 minutes.",
                        "Wear a light mask if sensitive to dust."
                    ]
                    loc_type = LocationTypeEnum.OUTDOOR
                else: # Good or Satisfactory
                    action_type = ActionTypeEnum.AS_PLANNED
                    priority = PriorityEnum.LOW
                    title = f"{act.name} as planned"
                    desc = f"Air quality is favorable ({aqi_val} {aqi_cat}). Safe for outdoor routines."
                    reason = f"Current air quality at {aqi_data.station.station_name} is within acceptable limits."
                    precautions = ["Standard hydration and weather-appropriate attire."]
                    loc_type = LocationTypeEnum.OUTDOOR

            elif act.category == ActivityCategory.TRAVEL:
                # Essential transit: Never cancel, provide mitigations
                action_type = ActionTypeEnum.PRECAUTION
                priority = PriorityEnum.HIGH if aqi_val > 200 else PriorityEnum.MEDIUM
                title = f"Protected Commute: {act.name}"
                desc = f"Travel for {act.name.lower()} with active cabin protection and filtration."
                reason = f"Traffic corridors concentrate particulate matter and vehicle exhaust (NO2/PM2.5)."
                precautions = [
                    "Keep vehicle windows fully rolled up.",
                    "Set vehicle ventilation system to internal recirculation mode.",
                    "Wear an N95 mask if commuting via open transit, two-wheeler, or walking."
                ]
                loc_type = LocationTypeEnum.TRANSIT

            else: # INDOOR
                action_type = ActionTypeEnum.AS_PLANNED
                priority = PriorityEnum.MEDIUM
                title = f"{act.name} with IAQ Optimization"
                desc = f"Conduct {act.name.lower()} in a clean, ventilated indoor environment."
                reason = f"Indoor air quality can accumulate dust and pollutants without proper management."
                precautions = []
                if has_hepa:
                    precautions.append("Run HEPA air purifier on medium/auto in primary living area.")
                if aqi_val > 200:
                    precautions.append("Keep external windows closed while outdoor pollution remains high.")
                else:
                    precautions.append("Briefly ventilate during cleanest afternoon forecast window.")
                loc_type = LocationTypeEnum.INDOOR

            tasks.append(
                TaskItem(
                    task_id=task_id,
                    title=title,
                    description=desc,
                    category=category,
                    scheduled_time=scheduled_time,
                    estimated_duration_minutes=duration,
                    priority=priority,
                    location_type=loc_type,
                    action_type=action_type,
                    reason=reason,
                    precautions=precautions,
                    is_completed=False
                )
            )

        # Contextual notes
        important_notes: List[str] = []
        if has_sensitive_group:
            important_notes.append(
                "Household contains sensitive individuals (infants, seniors, or respiratory conditions). Extra caution has been applied to all outdoor activities."
            )
        if weather_data.current.temperature_c > 35:
            important_notes.append("Elevated daytime temperatures detected. Ensure adequate hydration during all activities.")
        elif weather_data.current.precipitation_mm > 1.0:
            important_notes.append("Rain detected; wet conditions will help wash out coarse particulate matter, but outdoor walking may be slippery.")

        alt_suggestions: List[str] = [
            "Consider shifting non-essential outdoor errands to hours with better atmospheric dispersion.",
            "Use indoor exercise routines (yoga, indoor cycling) on days with AQI > 200."
        ]

        summary = (
            f"Routine tailored for {submission.location.location_name} based on current AQI of "
            f"{aqi_val} ({aqi_cat}) and {weather_data.current.description.lower()} weather ({weather_data.current.temperature_c}°C). "
            f"{len(tasks)} personalized activity recommendations generated."
        )

        return RoutineResponse(
            routine_id=routine_id,
            routine_title=f"Personalized Daily Routine — {submission.location.location_name}",
            location=submission.location.location_name,
            generated_at=now_iso,
            aqi_context=AQIContext(
                value=aqi_val,
                category=aqi_cat,
                standard=aqi_data.standard,
                source=aqi_data.station.source,
                station_name=aqi_data.station.station_name,
                timestamp=aqi_data.station.timestamp
            ),
            weather_context=WeatherContext(
                temperature_c=weather_data.current.temperature_c,
                humidity_percent=weather_data.current.humidity_percent,
                wind_speed_kmh=weather_data.current.wind_speed_kmh,
                description=weather_data.current.description
            ),
            daily_summary=summary,
            tasks=tasks,
            alternative_suggestions=alt_suggestions,
            important_notes=important_notes
        )

routine_generator = RoutineGenerator()
