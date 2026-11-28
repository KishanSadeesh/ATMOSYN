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
from app.schemas.advisor import AdvisorAnswerResponse, AdvisorQuestion, AdvisorOption
from app.services.scheduler import (
    compute_interval_duration,
    find_best_outdoor_slot,
)

client = TestClient(app)


@pytest.fixture(autouse=True)
def override_auth():
    app.dependency_overrides[get_current_user_id] = lambda: "test_part5_7_user"
    yield
    app.dependency_overrides.pop(get_current_user_id, None)


def test_answer_event_idempotency():
    start_res = client.post("/api/advisor/start", json={})
    assert start_res.status_code == 200

    mock_resp = AdvisorAnswerResponse(
        status="next_question",
        question=AdvisorQuestion(
            question_id="q_followup_1",
            semantic_key="indoor_workout_acceptance",
            text="Indoor workout okay?",
            type="single",
            options=[
                AdvisorOption(id="yes", label="Yes"),
                AdvisorOption(id="no", label="No"),
            ],
            allow_skip=True,
            source="ai",
        ),
        followup_count=1,
    )

    with patch("app.api.v1.endpoints.advisor.question_engine.evaluate_next_step", new=AsyncMock(return_value=mock_resp)) as mock_eval:
        payload = {
            "currentStep": "adaptive_question",
            "selectedActivities": ["Walk / Run"],
            "followupCount": 0,
            "answer_event_id": "evt_same_123",
        }
        r1 = client.post("/api/advisor/answer", json=payload)
        r2 = client.post("/api/advisor/answer", json=payload)
        assert r1.status_code == 200
        assert r2.status_code == 200
        assert r1.json() == r2.json()
        assert mock_eval.await_count == 1

    sess_res = client.get("/api/advisor/session")
    assert sess_res.status_code == 200
    sess = sess_res.json()
    assert "q_followup_1" in sess["askedQuestionIds"]
    assert "indoor_workout_acceptance" in sess["askedQuestionKeys"]
    assert sess["currentQuestionId"] == "q_followup_1"
    assert sess["sessionVersion"] >= 2


def test_fixed_commitments_preserve_real_durations():
    assert compute_interval_duration("08:00", "15:00") == 420  # 7h school
    assert compute_interval_duration("09:00", "17:00") == 480  # 8h college
    assert compute_interval_duration("09:00", "18:00") == 540  # 9h office
    assert compute_interval_duration("22:00", "06:00") == 480  # overnight


def test_goal_engine_preserves_9h_office_and_commute():
    payload = {
        "answers": {
            "activities": ["Office", "Cycling", "Cooking"],
            "activity_details": {
                "Office": {
                    "schedule_type": "fixed",
                    "can_move": "Fixed",
                    "start_time": "09:00",
                    "end_time": "18:00",
                    "commute_duration_minutes": 45,
                },
                "Cycling": {
                    "schedule_type": "flexible",
                    "can_move": "Flexible",
                    "preferred_window": {"start": "06:00", "end": "10:00"},
                    "duration_minutes": 45,
                },
                "Cooking": {
                    "schedule_type": "flexible",
                    "can_move": "Flexible",
                    "duration_minutes": 30,
                },
            },
            "equipment": ["exhaust_fan"],
            "household": ["just_me"],
        },
        "current_aqi": {"aqi": 70, "category": "Satisfactory", "band": "Low"},
        "hourly_aqi": [
            {"time": "2026-11-28T06:00:00+05:30", "aqi": 60, "band": "Low"},
            {"time": "2026-11-28T07:00:00+05:30", "aqi": 65, "band": "Low"},
            {"time": "2026-11-28T08:00:00+05:30", "aqi": 90, "band": "Low"},
            {"time": "2026-11-28T09:00:00+05:30", "aqi": 140, "band": "Moderate"},
        ],
    }
    with patch("app.agents.goal_engine.get_nvidia_api_key", return_value=""):
        res = client.post("/api/advisor/goals/generate", json=payload)
    assert res.status_code == 200, res.text
    goals = res.json()["goals"]
    office_goals = [g for g in goals if g["linked_activity"] == "Office"]
    assert len(office_goals) == 1
    assert office_goals[0]["start_time"] == "09:00"
    assert office_goals[0]["duration_minutes"] == 540


def test_outdoor_45min_evaluates_all_overlapping_hours():
    hourly = [
        {"time": "2026-11-28T06:00:00+05:30", "aqi": 55, "band": "Low"},
        {"time": "2026-11-28T07:00:00+05:30", "aqi": 220, "band": "High"},
        {"time": "2026-11-28T08:00:00+05:30", "aqi": 75, "band": "Low"},
        {"time": "2026-11-28T09:00:00+05:30", "aqi": 80, "band": "Low"},
    ]
    # Window 06:30-09:30 for 45 min: 06:30-07:15 overlaps 07:00 (AQI 220), so 08:00-08:45 (max 75) wins!
    res = find_best_outdoor_slot(
        preferred_start="06:30",
        preferred_end="09:30",
        duration_minutes=45,
        hourly_aqi=hourly,
        fixed_blocks=[],
    )
    assert res.status == "optimal_outdoor_window"
    assert res.start_time == "08:00"
    assert res.end_time == "08:45"
    assert res.max_aqi == 75
    assert "completely safe" not in res.reason.lower()


def test_outdoor_missing_hourly_aqi_never_fabricates():
    res = find_best_outdoor_slot(
        preferred_start="06:00",
        preferred_end="09:00",
        duration_minutes=45,
        hourly_aqi=[],
        fixed_blocks=[],
    )
    assert res.status == "insufficient_forecast"
    assert res.start_time is None
