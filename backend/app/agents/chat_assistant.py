from typing import Optional, Dict, Any
from app.core.config import settings
from app.agents.prompts import CHAT_SYSTEM_PROMPT

class ChatAssistant:
    """
    AI Conversational Assistant answering questions regarding AQI,
    recommendations, precautions, and routine context.
    """

    async def answer_question(
        self,
        query: str,
        context: Optional[Dict[str, Any]] = None
    ) -> str:
        if settings.GEMINI_API_KEY:
            try:
                import google.generativeai as genai
                genai.configure(api_key=settings.GEMINI_API_KEY)
                model = genai.GenerativeModel(
                    model_name="gemini-1.5-flash",
                    system_instruction=CHAT_SYSTEM_PROMPT
                )
                prompt = f"User Question: {query}\n\nCurrent Environmental Context:\n{context or 'No environmental context provided.'}"
                response = await model.generate_content_async(prompt)
                return response.text.strip()
            except Exception as e:
                print(f"[ChatAssistant] Gemini chat error: {e}")

        # Deterministic Contextual Fallback
        query_lower = query.lower()
        aqi_val = context.get("aqi", {}).get("value", 150) if context else 150
        cat = context.get("aqi", {}).get("category", "Moderate") if context else "Moderate"

        if "running" in query_lower or "exercise" in query_lower or "workout" in query_lower:
            if aqi_val > 200:
                return (
                    f"Given the current AQI of {aqi_val} ({cat}), outdoor strenuous workouts are not recommended. "
                    "Aerobic respiration increases particulate inhalation into lung alveoli. "
                    "We recommend substituting with an indoor workout or waiting until afternoon hours when dispersion improves."
                )
            else:
                return (
                    f"With current AQI at {aqi_val} ({cat}), light to moderate outdoor workouts are generally acceptable for healthy adults. "
                    "Sensitive individuals should still monitor breathing and keep sessions under 45 minutes."
                )

        if "mask" in query_lower:
            return (
                "For particulate pollution (PM2.5 and PM10), simple cloth or surgical masks provide minimal filtration. "
                "Use a well-fitting N95, KN95, or FFP2 respirator with an airtight nasal seal for effective protection during outdoor travel."
            )

        if "purifier" in query_lower or "indoor" in query_lower:
            return (
                "To optimize indoor air quality: run a true HEPA air purifier in closed rooms, seal external window drafts during morning peak pollution, "
                "and ensure kitchen exhaust is running while frying or cooking to prevent internal PM2.5 accumulation."
            )

        return (
            f"Current environmental conditions indicate an AQI of {aqi_val} ({cat}). "
            "Urban Air Guardian recommends minimizing non-essential prolonged outdoor exposure during high pollution hours and wearing certified filtration masks when commuting."
        )

chat_assistant = ChatAssistant()
