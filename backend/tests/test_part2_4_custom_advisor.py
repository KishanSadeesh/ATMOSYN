import os
import sys

backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

import pytest
from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient

from app.main import app
from app.core.auth import get_current_user_id
from app.core.config import settings
from app.core.llm import get_nvidia_chat_url, call_nvidia_json

client = TestClient(app)


@pytest.fixture(autouse=True)
def override_auth():
    app.dependency_overrides[get_current_user_id] = lambda: "test_part2_4_user"
    yield
    app.dependency_overrides.pop(get_current_user_id, None)


def test_nvidia_endpoint_and_config():
    url = get_nvidia_chat_url()
    assert url == "https://integrate.api.nvidia.com/v1/chat/completions"
    assert settings.NVIDIA_MODEL


@pytest.mark.asyncio
async def test_nvidia_handles_missing_key_gracefully():
    with patch.object(settings, "NVIDIA_API_KEY", ""):
        res = await call_nvidia_json("sys", "user")
        assert res is None


def test_custom_entry_validation_empty_and_too_long():
    res_empty = client.post("/api/advisor/custom-entry/parse", json={"text": "   "})
    assert res_empty.status_code == 422

    res_long = client.post("/api/advisor/custom-entry/parse", json={"text": "a" * 501})
    assert res_long.status_code == 422


def test_custom_entry_hospital_fixed_time():
    with patch("app.agents.custom_entry_parser.get_nvidia_api_key", return_value=""):
        res = client.post(
            "/api/advisor/custom-entry/parse",
            json={"text": "I need to visit the hospital at 11 AM and return home by 1 PM."},
        )
    assert res.status_code == 200, res.text
    data = res.json()
    parsed = data["parsed"]
    assert parsed["entry_type"] == "activity"
    assert parsed["involves_travel"] is True
    assert parsed["schedule_type"] == "fixed"
    assert parsed["explicit_start_time"] == "11:00"
    assert parsed["explicit_end_time"] == "13:00"
    assert "commute_duration" in parsed["missing_fields"]


def test_custom_entry_yoga_explicit_duration():
    with patch("app.agents.custom_entry_parser.get_nvidia_api_key", return_value=""):
        res = client.post(
            "/api/advisor/custom-entry/parse",
            json={"text": "I want to do yoga for 30 minutes."},
        )
    assert res.status_code == 200, res.text
    parsed = res.json()["parsed"]
    assert parsed["entry_type"] == "activity"
    assert parsed["environment"] == "indoor"
    assert parsed["explicit_duration_minutes"] == 30
    assert "duration" not in parsed["missing_fields"]


def test_custom_entry_planning_constraint():
    with patch("app.agents.custom_entry_parser.get_nvidia_api_key", return_value=""):
        res = client.post(
            "/api/advisor/custom-entry/parse",
            json={"text": "I am only available after 5 PM."},
        )
    assert res.status_code == 200, res.text
    parsed = res.json()["parsed"]
    assert parsed["entry_type"] == "constraint"
    assert parsed["explicit_start_time"] == "17:00"


def test_custom_entry_cycle_before_college_triggers_followup():
    with patch("app.agents.custom_entry_parser.get_nvidia_api_key", return_value=""):
        parse_res = client.post(
            "/api/advisor/custom-entry/parse",
            json={"text": "I want to cycle before college."},
        )
    assert parse_res.status_code == 200
    entry = parse_res.json()

    with patch("app.agents.question_engine.get_nvidia_api_key", return_value=""):
        q_res = client.post(
            "/api/advisor/answer",
            json={
                "answers": {"activities": [entry["original_text"]]},
                "followup_count": 0,
                "custom_entries": [entry],
            },
        )
    assert q_res.status_code == 200
    data = q_res.json()
    assert data["status"] == "next_question"
    assert data["question"]["semantic_key"] == "college_start_time"
    assert "college" in data["question"]["text"].lower()


def test_duplicate_and_skipped_question_not_repeated():
    with patch("app.agents.question_engine.get_nvidia_api_key", return_value=""):
        res = client.post(
            "/api/advisor/answer",
            json={
                "answers": {"activities": ["Walk / Run"]},
                "followup_count": 0,
                "skipped_question_ids": ["q_followup_indoor_workout"],
                "asked_question_keys": ["indoor_workout_acceptance"],
            },
        )
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ready_for_goals"
    assert data["question"] is None
