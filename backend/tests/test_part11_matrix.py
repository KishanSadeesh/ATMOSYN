import os
import sys

backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

import httpx
import pytest
from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient

from app.main import app
from app.core.auth import get_current_user_id
from app.core.config import settings
from app.core.llm import call_nvidia_json

client = TestClient(app)


@pytest.fixture(autouse=True)
def override_auth():
    app.dependency_overrides[get_current_user_id] = lambda: "test_part11_user"
    yield
    app.dependency_overrides.pop(get_current_user_id, None)


def test_custom_yoga_missing_duration_asks_followup_and_explicit_skips_it():
    with patch("app.agents.custom_entry_parser.get_nvidia_api_key", return_value=""):
        missing_entry = client.post(
            "/api/advisor/custom-entry/parse",
            json={"text": "I want to do yoga."},
        ).json()
        explicit_entry = client.post(
            "/api/advisor/custom-entry/parse",
            json={"text": "I want to do yoga for 30 minutes."},
        ).json()

    with patch("app.agents.question_engine.get_nvidia_api_key", return_value=""):
        q_missing = client.post(
            "/api/advisor/answer",
            json={"answers": {"activities": [missing_entry["original_text"]]}, "followup_count": 0, "custom_entries": [missing_entry]},
        ).json()
        q_explicit = client.post(
            "/api/advisor/answer",
            json={"answers": {"activities": [explicit_entry["original_text"]]}, "followup_count": 0, "custom_entries": [explicit_entry]},
        ).json()

    assert q_missing["status"] == "next_question"
    assert "practise" in q_missing["question"]["text"].lower() or "long" in q_missing["question"]["text"].lower()
    assert q_explicit["status"] == "ready_for_goals"


def test_ai_duplicate_semantic_key_rejected():
    dup_payload = {
        "ready_for_goals": False,
        "question": {
            "question_id": "q_dup_99",
            "semantic_key": "indoor_workout_acceptance",
            "text": "Workout inside instead?",
            "type": "single",
            "options": [{"id": "yes", "label": "Yes"}, {"id": "no", "label": "No"}],
            "allow_skip": True,
        },
    }
    with patch("app.agents.question_engine.get_nvidia_api_key", return_value="nvapi-test"), \
         patch("app.agents.question_engine.call_nvidia_json", new=AsyncMock(return_value=dup_payload)):
        res = client.post(
            "/api/advisor/answer",
            json={
                "answers": {"activities": ["Study"]},
                "followup_count": 0,
                "asked_question_keys": ["indoor_workout_acceptance"],
            },
        )
    assert res.status_code == 200
    assert res.json()["status"] == "ready_for_goals"


@pytest.mark.asyncio
async def test_nvidia_timeout_returns_none_safely():
    with patch.object(settings, "NVIDIA_API_KEY", "nvapi-test"), \
         patch("httpx.AsyncClient.post", side_effect=httpx.TimeoutException("timeout")):
        res = await call_nvidia_json("sys", "user", timeout_seconds=1.0)
        assert res is None


def test_session_refresh_preserves_question_history():
    client.post("/api/advisor/start", json={})
    with patch("app.agents.question_engine.get_nvidia_api_key", return_value=""):
        client.post(
            "/api/advisor/answer",
            json={
                "currentStep": "adaptive_question",
                "selectedActivities": ["Walk / Run"],
                "followupCount": 0,
                "answer_event_id": "evt_refresh_1",
            },
        )
    restored = client.get("/api/advisor/session").json()
    assert "q_followup_indoor_workout" in restored["askedQuestionIds"]
    assert "indoor_workout_acceptance" in restored["askedQuestionKeys"]


def test_7h_school_8h_college_unknown_end_and_missing_weather():
    payload = {
        "answers": {
            "activities": ["School / College", "Cycling"],
            "activity_details": {
                "School / College": {
                    "schedule_type": "fixed",
                    "can_move": "Fixed",
                    "start_time": "08:00",
                    "end_time": "15:00",
                },
                "Cycling": {
                    "schedule_type": "flexible",
                    "can_move": "Flexible",
                    "preferred_window": {"start": "06:00", "end": "18:00"},
                    "duration_minutes": 45,
                },
            },
        },
        "target_goal_count": 2,
        "current_aqi": {"aqi": 65, "category": "Satisfactory", "band": "Low"},
        "hourly_aqi": [
            {"time": "2026-11-28T06:00:00+05:30", "aqi": 60, "band": "Low"},
            {"time": "2026-11-28T07:00:00+05:30", "aqi": 65, "band": "Low"},
            {"time": "2026-11-28T16:00:00+05:30", "aqi": 80, "band": "Low"},
        ],
        "current_weather": None,
        "hourly_weather": None,
    }
    with patch("app.agents.goal_engine.get_nvidia_api_key", return_value=""):
        res = client.post("/api/advisor/goals/generate", json=payload)
    assert res.status_code == 200, res.text
    goals = res.json()["goals"]
    school = next(g for g in goals if g["linked_activity"] == "School / College")
    cycling = next(g for g in goals if g["linked_activity"] == "Cycling")
    assert school["duration_minutes"] == 420
    assert cycling["start_time"] == "06:00"
