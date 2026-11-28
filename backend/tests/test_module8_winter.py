import sys
import os
from datetime import date

backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.core.auth import get_current_user_id
from app.services.winter_service import compute_winter_mode

client = TestClient(app)


@pytest.fixture(autouse=True)
def override_auth():
    app.dependency_overrides[get_current_user_id] = lambda: "test_winter_user"
    yield
    app.dependency_overrides.pop(get_current_user_id, None)


def test_compute_winter_mode_flags():
    # Cold season (Nov-Feb) in Northern Hemisphere
    assert compute_winter_mode(temperature_c=26.0, aqi=60, latitude=28.6, current_date=date(2026, 12, 15)) is True
    # Non-winter month, warm temp, low AQI
    assert compute_winter_mode(temperature_c=28.0, aqi=70, latitude=28.6, current_date=date(2026, 6, 15)) is False
    # Non-winter month, low temperature
    assert compute_winter_mode(temperature_c=16.0, aqi=70, latitude=28.6, current_date=date(2026, 6, 15)) is True
    # Non-winter month, warm temp, High AQI
    assert compute_winter_mode(temperature_c=30.0, aqi=240, latitude=28.6, current_date=date(2026, 6, 15)) is True
    # Southern Hemisphere winter (May-Aug)
    assert compute_winter_mode(temperature_c=22.0, aqi=50, latitude=-33.8, current_date=date(2026, 7, 10)) is True


def _assert_goal_constraints(goals):
    assert 3 <= len(goals) <= 7
    for g in goals:
        assert len(g["title"].split()) <= 6, f"Title too long: {g['title']}"
        assert len(g["reason"].split()) <= 12, f"Reason too long: {g['reason']}"
        assert len(g["tips"]) <= 2
        for t in g["tips"]:
            assert len(t.split()) <= 8, f"Tip too long: {t}"
        text_blob = f"{g['title']} {g['reason']} {' '.join(g['tips'])}".lower()
        assert "completely safe" not in text_blob
        assert "100% safe" not in text_blob


def test_scenario_1_winter_high_aqi():
    """Scenario 1: Winter + High AQI."""
    payload = {
        "answers": {
            "activities": ["Walk / Run", "Office", "Cooking", "Cleaning"],
            "activity_details": {
                "Walk / Run": {"when": "Morning", "duration": "30–60 min", "can_move": "Flexible"},
                "Office": {"when": "Morning", "duration": "2 h+", "can_move": "Fixed"},
                "Cooking": {"when": "Evening", "duration": "30–60 min", "can_move": "Flexible"},
                "Cleaning": {"when": "Afternoon", "duration": "15–30 min", "can_move": "Flexible"},
            },
            "equipment": ["air_purifier", "exhaust_fan", "open_windows"],
            "household": ["just_me"],
        },
        "current_aqi": {"aqi": 295, "category": "Poor", "band": "High"},
        "hourly_aqi": [
            {"time": "2026-11-28T07:00:00+05:30", "aqi": 320, "band": "High"},
            {"time": "2026-11-28T14:00:00+05:30", "aqi": 210, "band": "High"},
        ],
        "current_weather": {"temperature_c": 11.5, "humidity_percent": 78, "wind_speed_kmh": 3.2, "condition": "Mist"},
        "is_winter": True,
    }
    res = client.post("/api/advisor/goals/generate", json=payload)
    assert res.status_code == 200, res.text
    goals = res.json()["goals"]
    _assert_goal_constraints(goals)
    print("\n=== SCENARIO 1: WINTER + HIGH AQI ===")
    for g in goals:
        print(f"[{g['start_time']} | {g['duration_minutes']}m | {g['place_type']}] {g['title']} | {g['reason']} | Tips: {g['tips']}")


def test_scenario_2_winter_low_aqi():
    """Scenario 2: Winter + Low AQI."""
    payload = {
        "answers": {
            "activities": ["Walk / Run", "Work from home", "Cooking"],
            "activity_details": {
                "Walk / Run": {"when": "Morning", "duration": "30–60 min", "can_move": "Flexible"},
                "Work from home": {"when": "Morning", "duration": "2 h+", "can_move": "Flexible"},
                "Cooking": {"when": "Evening", "duration": "30–60 min", "can_move": "Flexible"},
            },
            "equipment": ["open_windows", "exhaust_fan"],
            "household": ["just_me"],
        },
        "current_aqi": {"aqi": 68, "category": "Satisfactory", "band": "Low"},
        "hourly_aqi": [
            {"time": "2026-11-28T07:00:00+05:30", "aqi": 82, "band": "Low"},
            {"time": "2026-11-28T13:00:00+05:30", "aqi": 48, "band": "Low"},
        ],
        "current_weather": {"temperature_c": 14.0, "humidity_percent": 62, "wind_speed_kmh": 8.5, "condition": "Clear"},
        "is_winter": True,
    }
    res = client.post("/api/advisor/goals/generate", json=payload)
    assert res.status_code == 200, res.text
    goals = res.json()["goals"]
    _assert_goal_constraints(goals)
    assert any(g["place_type"] == "outdoor_best_hour" for g in goals)
    print("\n=== SCENARIO 2: WINTER + LOW AQI ===")
    for g in goals:
        print(f"[{g['start_time']} | {g['duration_minutes']}m | {g['place_type']}] {g['title']} | {g['reason']} | Tips: {g['tips']}")


def test_scenario_3_non_winter_high_aqi():
    """Scenario 3: Non-winter + High AQI."""
    payload = {
        "answers": {
            "activities": ["Cycling", "Office", "Cooking"],
            "activity_details": {
                "Cycling": {"when": "Morning", "duration": "30–60 min", "can_move": "Flexible"},
                "Office": {"when": "Morning", "duration": "2 h+", "can_move": "Fixed"},
                "Cooking": {"when": "Evening", "duration": "30–60 min", "can_move": "Flexible"},
            },
            "equipment": ["ac", "air_purifier"],
            "household": ["just_me"],
        },
        "current_aqi": {"aqi": 245, "category": "Poor", "band": "High"},
        "hourly_aqi": [
            {"time": "2026-06-15T07:00:00+05:30", "aqi": 260, "band": "High"},
            {"time": "2026-06-15T15:00:00+05:30", "aqi": 215, "band": "High"},
        ],
        "current_weather": {"temperature_c": 34.0, "humidity_percent": 40, "wind_speed_kmh": 14.0, "condition": "Hazy"},
        "is_winter": False,
    }
    res = client.post("/api/advisor/goals/generate", json=payload)
    assert res.status_code == 200, res.text
    goals = res.json()["goals"]
    _assert_goal_constraints(goals)
    print("\n=== SCENARIO 3: NON-WINTER + HIGH AQI ===")
    for g in goals:
        print(f"[{g['start_time']} | {g['duration_minutes']}m | {g['place_type']}] {g['title']} | {g['reason']} | Tips: {g['tips']}")


def test_scenario_4_winter_kids_and_older_adults():
    """Scenario 4: Winter + household with kids and older adults."""
    payload = {
        "answers": {
            "activities": ["Kids' park", "Rest", "Cooking"],
            "activity_details": {
                "Kids' park": {"when": "Evening", "duration": "30–60 min", "can_move": "Flexible"},
                "Rest": {"when": "Afternoon", "duration": "1–2 h", "can_move": "Flexible"},
                "Cooking": {"when": "Evening", "duration": "30–60 min", "can_move": "Flexible"},
            },
            "equipment": ["air_purifier", "exhaust_fan", "open_windows"],
            "household": ["kids under 5", "older adults"],
        },
        "current_aqi": {"aqi": 270, "category": "Poor", "band": "High"},
        "hourly_aqi": [
            {"time": "2026-11-28T08:00:00+05:30", "aqi": 290, "band": "High"},
            {"time": "2026-11-28T14:00:00+05:30", "aqi": 195, "band": "Moderate"},
        ],
        "current_weather": {"temperature_c": 9.5, "humidity_percent": 82, "wind_speed_kmh": 2.5, "condition": "Fog"},
        "is_winter": True,
    }
    res = client.post("/api/advisor/goals/generate", json=payload)
    assert res.status_code == 200, res.text
    goals = res.json()["goals"]
    _assert_goal_constraints(goals)
    print("\n=== SCENARIO 4: WINTER + KIDS & OLDER ADULTS ===")
    for g in goals:
        print(f"[{g['start_time']} | {g['duration_minutes']}m | {g['place_type']}] {g['title']} | {g['reason']} | Tips: {g['tips']}")
