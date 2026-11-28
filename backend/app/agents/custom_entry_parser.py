import json
import logging
import re
import uuid
from typing import Any, Dict, List, Optional
from app.core.llm import call_nvidia_json, get_nvidia_api_key
from app.prompts.advisor_prompts import (
    CUSTOM_ENTRY_PARSE_SYSTEM_PROMPT,
    CUSTOM_ENTRY_PARSE_USER_PROMPT_TEMPLATE,
)
from app.schemas.advisor import (
    CustomEntryParseRequest,
    CustomEntryParseResponse,
    ParsedCustomEntry,
)

logger = logging.getLogger(__name__)


def _to_24h(hour: int, minute: int, meridiem: Optional[str]) -> Optional[str]:
    if meridiem:
        mer = meridiem.lower()
        if mer == "pm" and hour < 12:
            hour += 12
        elif mer == "am" and hour == 12:
            hour = 0
    if 0 <= hour <= 23 and 0 <= minute <= 59:
        return f"{hour:02d}:{minute:02d}"
    return None


def _extract_explicit_times(text: str) -> List[str]:
    """Extract explicit clock times like '11 AM', '1:30 PM', '17:00' without inferring."""
    times: List[str] = []
    pattern = re.compile(r"\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b|\b([01]?\d|2[0-3]):([0-5]\d)\b", re.IGNORECASE)
    for m in pattern.finditer(text):
        if m.group(1) is not None:
            h = int(m.group(1))
            mins = int(m.group(2) or 0)
            t = _to_24h(h, mins, m.group(3))
            if t:
                times.append(t)
        elif m.group(4) is not None:
            t = _to_24h(int(m.group(4)), int(m.group(5)), None)
            if t:
                times.append(t)
    return times


def _extract_explicit_duration(text: str) -> Optional[int]:
    """Extract explicit duration in minutes only when explicitly stated."""
    m_min = re.search(r"\b(\d{1,3})\s*(?:min|mins|minute|minutes)\b", text, re.IGNORECASE)
    if m_min:
        val = int(m_min.group(1))
        if 1 <= val <= 1440:
            return val
    m_hr = re.search(r"\b(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b", text, re.IGNORECASE)
    if m_hr:
        val = int(round(float(m_hr.group(1)) * 60))
        if 1 <= val <= 1440:
            return val
    return None


class CustomEntryParser:
    """
    Parses natural-language custom activities and planning constraints using NVIDIA AI,
    with Pydantic validation and a conservative deterministic fallback.
    """

    async def parse(
        self,
        req: CustomEntryParseRequest,
        profile_context: Optional[Dict[str, Any]] = None,
    ) -> CustomEntryParseResponse:
        entry_id = f"custom_{uuid.uuid4().hex[:8]}"
        existing_context = {
            "selected_activities": req.selected_activities,
            "existing_custom_entries": req.existing_custom_entries,
            "planning_constraints": req.planning_constraints,
            "activity_details": req.activity_details,
            "answers": req.answers,
            "profile": profile_context or {},
        }

        if get_nvidia_api_key():
            parsed = await self._parse_with_nvidia(req.text, existing_context)
            if parsed is not None:
                return CustomEntryParseResponse(
                    entry_id=entry_id,
                    original_text=req.text,
                    parsed=parsed,
                    source="nvidia_ai",
                )

        fallback_parsed = self._fallback_parse(req.text, existing_context)
        return CustomEntryParseResponse(
            entry_id=entry_id,
            original_text=req.text,
            parsed=fallback_parsed,
            source="fallback",
        )

    async def _parse_with_nvidia(
        self,
        raw_text: str,
        existing_context: Dict[str, Any],
    ) -> Optional[ParsedCustomEntry]:
        user_prompt = CUSTOM_ENTRY_PARSE_USER_PROMPT_TEMPLATE.format(
            raw_text=raw_text.replace('"', '\\"'),
            existing_context_json=json.dumps(existing_context, indent=2),
        )
        for attempt in range(2):
            result = await call_nvidia_json(
                system_prompt=CUSTOM_ENTRY_PARSE_SYSTEM_PROMPT,
                user_prompt=user_prompt,
                temperature=0.1,
                response_model=ParsedCustomEntry,
            )
            if result is not None:
                return result
            logger.warning("[CustomEntryParser] NVIDIA parse attempt %d returned invalid/empty result", attempt + 1)
        return None

    def _fallback_parse(
        self,
        raw_text: str,
        existing_context: Dict[str, Any],
    ) -> ParsedCustomEntry:
        lower = raw_text.lower()
        times = _extract_explicit_times(raw_text)
        duration = _extract_explicit_duration(raw_text)

        # Distinguish planning constraints vs activities
        constraint_cues = [
            "only available",
            "available after",
            "available before",
            "not available",
            "unavailable",
            "free after",
            "free before",
            "busy until",
            "cannot go out",
        ]
        is_constraint = any(cue in lower for cue in constraint_cues) and not any(
            act_cue in lower
            for act_cue in ["walk", "run", "cycle", "cycling", "yoga", "hospital", "garden", "pick up", "visit", "event", "appointment"]
        )

        start_time = times[0] if len(times) >= 1 else None
        end_time = times[1] if len(times) >= 2 else None

        time_window = None
        window_match = re.search(
            r"\b((?:after|before|around|in the)\s+(?:\d{1,2}(?::\d{2})?\s*(?:am|pm)|noon|morning|afternoon|evening|night))\b",
            raw_text,
            re.IGNORECASE,
        )
        if window_match:
            time_window = window_match.group(1).strip()

        if is_constraint:
            return ParsedCustomEntry(
                entry_type="constraint",
                description=raw_text.strip(),
                environment="unknown",
                involves_travel=False,
                schedule_type="fixed" if (start_time or time_window) else "unknown",
                explicit_start_time=start_time,
                explicit_end_time=end_time,
                explicit_time_window=time_window,
                explicit_duration_minutes=duration,
                missing_fields=[],
                ambiguities=[],
                needs_clarification=False,
            )

        outdoor_cues = ["walk", "dog", "cycle", "cycling", "garden", "gardening", "outdoor", "park", "run", "jog"]
        indoor_cues = ["yoga", "indoor", "study", "read", "cook", "clean", "meditat"]
        travel_cues = ["hospital", "clinic", "appointment", "pick up", "school", "college", "office", "visit", "travel", "commute"]

        involves_travel = any(c in lower for c in travel_cues)
        if any(c in lower for c in outdoor_cues):
            environment = "outdoor"
        elif any(c in lower for c in indoor_cues):
            environment = "indoor"
        else:
            environment = "unknown"

        is_fixed = bool(start_time and (involves_travel or "at " in lower or "appointment" in lower or "pick up" in lower))
        schedule_type = "fixed" if is_fixed else ("flexible" if (duration or time_window or environment != "unknown") else "unknown")

        missing: List[str] = []
        if involves_travel and start_time:
            missing.append("commute_duration")
        if "before college" in lower and "college" not in json.dumps(existing_context).lower():
            missing.append("college_start_time")
        if not start_time and not end_time and not duration and not time_window:
            missing.append("duration")
        elif not duration and not (start_time and end_time):
            missing.append("duration")

        return ParsedCustomEntry(
            entry_type="activity",
            description=raw_text.strip(),
            environment=environment,
            involves_travel=involves_travel,
            schedule_type=schedule_type,
            explicit_start_time=start_time,
            explicit_end_time=end_time,
            explicit_time_window=time_window,
            explicit_duration_minutes=duration,
            missing_fields=missing,
            ambiguities=[],
            needs_clarification=len(missing) > 0,
        )


custom_entry_parser = CustomEntryParser()
