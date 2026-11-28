import os
import sys

backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

import pytest
from unittest.mock import patch
from fastapi.testclient import TestClient

from app.main import app
from app.core.auth import get_current_user_id

client = TestClient(app)


@pytest.fixture(autouse=True)
def override_auth():
    app.dependency_overrides[get_current_user_id] = lambda: "test_part8_user"
    yield
    app.dependency_overrides.pop(get_current_user_id, None)


def test_user_defined_goal_count_1_or_2_goals():
    """User requests 1 goal or 2 goals -> never forced to 3."""
    for target in (1, 2):
        acts = ["Yoga", "Study"][:target]
        payload = {
            "answers": {"activities": acts, "activity_details": {}},
            "target_goal_count": target,
            "current_aqi": {"aqi": 80, "category": "Satisfactory", "band": "Low"},
        }
        with patch("app.agents.goal_engine.get_nvidia_api_key", return_value=""):
            res = client.post("/api/advisor/goals/generate", json=payload)
        assert res.status_code == 200, res.text
        data = res.json()
        assert data["status"] == "ok"
        assert len(data["goals"]) == target


def test_insufficient_activities_never_invents_filler():
    """User asks for 5 goals with only 3 activities -> returns insufficient_activities, no filler."""
    payload = {
        "answers": {"activities": ["Yoga", "Study", "Cooking"], "activity_details": {}},
        "target_goal_count": 5,
        "allow_fewer_goals": False,
        "current_aqi": {"aqi": 90, "category": "Satisfactory", "band": "Low"},
    }
    with patch("app.agents.goal_engine.get_nvidia_api_key", return_value=""):
        res = client.post("/api/advisor/goals/generate", json=payload)
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["status"] == "insufficient_activities"
    assert data["goals"] == []
    assert data["target_goal_count"] == 5
    assert data["available_activity_count"] == 3


def test_insufficient_activities_allow_fewer_succeeds():
    payload = {
        "answers": {"activities": ["Yoga", "Study", "Cooking"], "activity_details": {}},
        "target_goal_count": 5,
        "allow_fewer_goals": True,
        "current_aqi": {"aqi": 90, "category": "Satisfactory", "band": "Low"},
    }
    with patch("app.agents.goal_engine.get_nvidia_api_key", return_value=""):
        res = client.post("/api/advisor/goals/generate", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert len(data["goals"]) == 3


def test_more_activities_than_requested_prompts_prioritization():
    payload = {
        "answers": {"activities": ["Yoga", "Study", "Cooking", "Cleaning"], "activity_details": {}},
        "target_goal_count": 2,
        "current_aqi": {"aqi": 90, "category": "Satisfactory", "band": "Low"},
    }
    with patch("app.agents.goal_engine.get_nvidia_api_key", return_value=""):
        res = client.post("/api/advisor/goals/generate", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "needs_prioritization"
    assert data["goals"] == []


def test_custom_activity_included_without_duplication():
    custom_text = "I need to visit the hospital at 11 AM and return home by 1 PM."
    payload = {
        "answers": {"activities": [custom_text, "Yoga"], "activity_details": {}},
        "custom_entries": [
            {
                "entry_id": "custom_1",
                "original_text": custom_text,
                "parsed": {
                    "entry_type": "activity",
                    "description": "Visit hospital",
                    "environment": "outdoor",
                    "involves_travel": True,
                    "schedule_type": "fixed",
                    "explicit_start_time": "11:00",
                    "explicit_end_time": "13:00",
                    "explicit_duration_minutes": 120,
                    "missing_fields": ["commute_duration"],
                    "ambiguities": [],
                    "needs_clarification": True,
                },
            }
        ],
        "target_goal_count": 2,
        "current_aqi": {"aqi": 150, "category": "Moderate", "band": "Moderate"},
    }
    with patch("app.agents.goal_engine.get_nvidia_api_key", return_value=""):
        res = client.post("/api/advisor/goals/generate", json=payload)
    assert res.status_code == 200, res.text
    goals = res.json()["goals"]
    assert len(goals) == 2
    linked = [g["linked_activity"] for g in goals]
    assert linked.count(custom_text) == 1
    hospital_goal = next(g for g in goals if g["linked_activity"] == custom_text)
    assert hospital_goal["start_time"] == "11:00"
    assert hospital_goal["duration_minutes"] == 120


def test_part9_editing_fixed_commitment_recalculates_flexible_goals():
    """Editing a fixed commitment's start_time recalculates overlapping flexible goals."""
    start_res = client.post("/api/advisor/start", json={})
    assert start_res.status_code == 200

    goals = [
        {
            "goal_id": "goal_001",
            "title": "Office commute",
            "start_time": "09:00",
            "end_time": "17:00",
            "duration_minutes": 480,
            "schedule_type": "fixed",
            "place_type": "outdoor_essential",
            "linked_activity": "Office",
            "reason": "Essential trip.",
            "tips": ["Wear N95 mask."],
            "priority": "high",
        },
        {
            "goal_id": "goal_002",
            "title": "Morning yoga",
            "start_time": "07:00",
            "end_time": "07:30",
            "duration_minutes": 30,
            "schedule_type": "flexible",
            "place_type": "indoor",
            "linked_activity": "Yoga",
            "reason": "Indoor practice.",
            "tips": [],
            "priority": "medium",
        },
    ]
    save_res = client.post("/api/advisor/goals/save", json={"goals": goals})
    assert save_res.status_code == 200

    # User moves Office from 09:00 to 07:00 (which overlaps Yoga at 07:00!)
    dec_res = client.post(
        "/api/advisor/goals/goal_001/decision",
        json={
            "decision": "added",
            "modified_start_time": "07:00",
            "modified_title": "Early office commute",
            "modified_priority": "high",
            "current_goal_index": 0,
            "total_goals": 2,
        },
    )
    assert dec_res.status_code == 200, dec_res.text
    updated = dec_res.json()["updated_goals"]
    office = next(g for g in updated if g["goal_id"] == "goal_001")
    yoga = next(g for g in updated if g["goal_id"] == "goal_002")
    assert office["start_time"] == "07:00"
    assert yoga["start_time"] != "07:00"
    assert yoga["start_time"] >= "15:00" or yoga["start_time"] < "06:30"

