import sys
import os

backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.core.auth import get_current_user_id
from app.schemas.advisor import GoalItem, GoalGenerateRequest, GoalGenerateResponse

client = TestClient(app)


@pytest.fixture(autouse=True)
def override_auth():
    app.dependency_overrides[get_current_user_id] = lambda: "test_goal_user"
    yield
    app.dependency_overrides.pop(get_current_user_id, None)

def test_scenario_1_low_aqi():
    """Scenario 1: Low AQI (0-100) -> Outdoor activity allowed at best hour."""
    payload = {
        "answers": {
            "activities": ["Walk / Run", "Work from home", "Cooking"],
            "activity_details": {
                "Walk / Run": {"when": "Morning", "duration": "30–60 min", "can_move": "Flexible"},
                "Work from home": {"when": "Morning", "duration": "2 h+", "can_move": "Flexible"},
                "Cooking": {"when": "Evening", "duration": "30–60 min", "can_move": "Flexible"}
            },
            "equipment": ["open_windows", "air_purifier"],
            "household": ["just_me"]
        },
        "current_aqi": {"aqi": 45, "category": "Good", "band": "Low"},
        "hourly_aqi": [
            {"time": "2026-11-28T06:00:00+05:30", "aqi": 55, "band": "Low"},
            {"time": "2026-11-28T07:00:00+05:30", "aqi": 40, "band": "Low"},
            {"time": "2026-11-28T14:00:00+05:30", "aqi": 60, "band": "Low"}
        ],
        "is_winter": False
    }

    res = client.post("/api/advisor/goals/generate", json=payload)
    assert res.status_code == 200, res.text
    data = res.json()
    goals = data["goals"]
    assert 3 <= len(goals) <= 7
    # Outdoor best hour should exist for Walk / Run
    outdoor_goals = [g for g in goals if g["place_type"] == "outdoor_best_hour"]
    assert len(outdoor_goals) >= 1
    print("\n--- SCENARIO 1 (LOW AQI) ---")
    for g in goals:
        print(f"[{g['start_time']} | {g['duration_minutes']}m | {g['place_type']}] {g['title']} - Reason: {g['reason']}")

def test_scenario_2_moderate_aqi():
    """Scenario 2: Moderate AQI (101-200) -> Outdoor replaced with indoor alternative."""
    payload = {
        "answers": {
            "activities": ["Cycling", "Study", "Cooking"],
            "activity_details": {
                "Cycling": {"when": "Morning", "duration": "30–60 min", "can_move": "Flexible"},
                "Study": {"when": "Afternoon", "duration": "1–2 h", "can_move": "Flexible"},
                "Cooking": {"when": "Evening", "duration": "15–30 min", "can_move": "Flexible"}
            },
            "equipment": ["ac", "open_windows"],
            "household": ["just_me"]
        },
        "current_aqi": {"aqi": 145, "category": "Moderate", "band": "Moderate"},
        "hourly_aqi": [
            {"time": "2026-11-28T07:00:00+05:30", "aqi": 160, "band": "Moderate"},
            {"time": "2026-11-28T14:00:00+05:30", "aqi": 130, "band": "Moderate"}
        ]
    }

    res = client.post("/api/advisor/goals/generate", json=payload)
    assert res.status_code == 200, res.text
    data = res.json()
    goals = data["goals"]
    assert 3 <= len(goals) <= 7
    # Verify indoor-first: all goals in Moderate conditions are indoor
    assert all(g["place_type"] == "indoor" for g in goals)
    print("\n--- SCENARIO 2 (MODERATE AQI) ---")
    for g in goals:
        print(f"[{g['start_time']} | {g['duration_minutes']}m | {g['place_type']}] {g['title']} - Reason: {g['reason']}")

def test_scenario_3_high_aqi():
    """Scenario 3: High AQI (201+) -> Strict indoor alternatives, purifier guidance."""
    payload = {
        "answers": {
            "activities": ["Outdoor sports", "Work from home", "Cooking"],
            "activity_details": {
                "Outdoor sports": {"when": "Evening", "duration": "1–2 h", "can_move": "Flexible"},
                "Work from home": {"when": "Morning", "duration": "2 h+", "can_move": "Flexible"},
                "Cooking": {"when": "Evening", "duration": "30–60 min", "can_move": "Flexible"}
            },
            "equipment": ["air_purifier", "exhaust_fan"],
            "household": ["adults"]
        },
        "current_aqi": {"aqi": 280, "category": "Poor", "band": "High"},
        "hourly_aqi": [
            {"time": "2026-11-28T08:00:00+05:30", "aqi": 310, "band": "High"},
            {"time": "2026-11-28T16:00:00+05:30", "aqi": 250, "band": "High"}
        ],
        "is_winter": True
    }

    res = client.post("/api/advisor/goals/generate", json=payload)
    assert res.status_code == 200, res.text
    data = res.json()
    goals = data["goals"]
    assert 3 <= len(goals) <= 7
    # All activity goals must be indoor
    assert all(g["place_type"] == "indoor" for g in goals)
    print("\n--- SCENARIO 3 (HIGH AQI) ---")
    for g in goals:
        print(f"[{g['start_time']} | {g['duration_minutes']}m | {g['place_type']}] {g['title']} - Reason: {g['reason']}")

def test_scenario_4_missing_hourly_data():
    """Scenario 4: Missing hourly data -> No invented times, clear note in reason."""
    payload = {
        "answers": {
            "activities": ["Walk / Run", "Cleaning", "Rest"],
            "activity_details": {
                "Walk / Run": {"when": "Morning", "duration": "15–30 min", "can_move": "Flexible"},
                "Cleaning": {"when": "Morning", "duration": "30–60 min", "can_move": "Flexible"},
                "Rest": {"when": "Afternoon", "duration": "1–2 h", "can_move": "Flexible"}
            },
            "equipment": ["open_windows"],
            "household": ["just_me"]
        },
        "current_aqi": {"aqi": 160, "category": "Moderate", "band": "Moderate"},
        "hourly_aqi": [],  # Empty hourly data
        "is_winter": False
    }

    res = client.post("/api/advisor/goals/generate", json=payload)
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["is_hourly_available"] is False
    goals = data["goals"]
    assert 3 <= len(goals) <= 7
    # Verify notice in reason
    reasons_text = " ".join(g["reason"] for g in goals)
    assert "unavailable" in reasons_text.lower()
    print("\n--- SCENARIO 4 (MISSING HOURLY DATA) ---")
    for g in goals:
        print(f"[{g['start_time']} | {g['duration_minutes']}m | {g['place_type']}] {g['title']} - Reason: {g['reason']}")

def test_scenario_5_kids_and_older_adult():
    """Scenario 5: Sensitive members (kids <5, older adult) -> extra indoor care."""
    payload = {
        "answers": {
            "activities": ["Kids' park", "Work from home", "Cooking"],
            "activity_details": {
                "Kids' park": {"when": "Evening", "duration": "30–60 min", "can_move": "Flexible"},
                "Work from home": {"when": "Morning", "duration": "2 h+", "can_move": "Flexible"},
                "Cooking": {"when": "Evening", "duration": "30–60 min", "can_move": "Flexible"}
            },
            "equipment": ["air_purifier", "open_windows"],
            "household": ["young_kids", "older_adults", "sensitive"]
        },
        "current_aqi": {"aqi": 175, "category": "Moderate", "band": "Moderate"},
        "hourly_aqi": [
            {"time": "2026-11-28T10:00:00+05:30", "aqi": 180, "band": "Moderate"},
            {"time": "2026-11-28T16:00:00+05:30", "aqi": 150, "band": "Moderate"}
        ]
    }

    res = client.post("/api/advisor/goals/generate", json=payload)
    assert res.status_code == 200, res.text
    data = res.json()
    goals = data["goals"]
    assert 3 <= len(goals) <= 7
    # Should replace park with indoor active play
    kids_goals = [g for g in goals if "kids" in g["title"].lower() or "kids" in g["linked_activity"].lower()]
    assert len(kids_goals) >= 1
    assert kids_goals[0]["place_type"] == "indoor"
    print("\n--- SCENARIO 5 (KIDS & OLDER ADULTS) ---")
    for g in goals:
        print(f"[{g['start_time']} | {g['duration_minutes']}m | {g['place_type']}] {g['title']} - Reason: {g['reason']}")

def test_scenario_6_fixed_trips_only():
    """Scenario 6: Fixed trips only (Office, Hospital) -> Never cancelled, precautions provided."""
    payload = {
        "answers": {
            "activities": ["Office", "Hospital / Clinic", "Groceries"],
            "activity_details": {
                "Office": {"when": "Morning", "duration": "1–2 h", "can_move": "Fixed"},
                "Hospital / Clinic": {"when": "Afternoon", "duration": "1–2 h", "can_move": "Fixed"},
                "Groceries": {"when": "Evening", "duration": "30–60 min", "can_move": "Fixed"}
            },
            "equipment": ["ac"],
            "household": ["just_me"]
        },
        "current_aqi": {"aqi": 220, "category": "Poor", "band": "High"},
        "hourly_aqi": [
            {"time": "2026-11-28T08:30:00+05:30", "aqi": 240, "band": "High"},
            {"time": "2026-11-28T14:00:00+05:30", "aqi": 210, "band": "High"}
        ]
    }

    res = client.post("/api/advisor/goals/generate", json=payload)
    assert res.status_code == 200, res.text
    data = res.json()
    goals = data["goals"]
    assert 3 <= len(goals) <= 7
    # Essential trips preserved with outdoor_essential place_type
    essential_goals = [g for g in goals if g["place_type"] == "outdoor_essential"]
    assert len(essential_goals) >= 2
    # Check precautions in tips (e.g. N95 mask)
    all_tips = " ".join([t for g in essential_goals for t in g["tips"]])
    assert "mask" in all_tips.lower()
    print("\n--- SCENARIO 6 (FIXED ESSENTIAL TRIPS ONLY) ---")
    for g in goals:
        print(f"[{g['start_time']} | {g['duration_minutes']}m | {g['place_type']}] {g['title']} - Reason: {g['reason']}")

def test_schedule_non_overlapping_validation():
    """Verifies that schedule overlap rejection works in Pydantic."""
    # Test valid non-overlapping
    valid_goals = [
        GoalItem(goal_id="g1", title="Workout", start_time="07:00", duration_minutes=30, place_type="indoor", linked_activity="Run", reason="Air is moderate."),
        GoalItem(goal_id="g2", title="Commute", start_time="08:00", duration_minutes=60, place_type="outdoor_essential", linked_activity="Office", reason="Air is moderate."),
        GoalItem(goal_id="g3", title="Cooking", start_time="19:00", duration_minutes=45, place_type="indoor", linked_activity="Cook", reason="Keep windows closed.")
    ]
    resp = GoalGenerateResponse(goals=valid_goals)
    assert resp.total_goals == 3

    # Test overlapping intervals
    overlapping_goals = [
        GoalItem(goal_id="g1", title="Workout", start_time="07:00", duration_minutes=60, place_type="indoor", linked_activity="Run", reason="Air is moderate."),
        GoalItem(goal_id="g2", title="Commute", start_time="07:30", duration_minutes=30, place_type="outdoor_essential", linked_activity="Office", reason="Air is moderate."), # Overlaps with g1!
        GoalItem(goal_id="g3", title="Cooking", start_time="19:00", duration_minutes=45, place_type="indoor", linked_activity="Cook", reason="Keep windows closed.")
    ]
    rejected = False
    try:
        GoalGenerateResponse(goals=overlapping_goals)
    except Exception as e:
        rejected = True
    assert rejected, "Validator failed to catch overlapping goals"
    print("\nNon-overlapping Interval Validation: Strictly verified.")

if __name__ == "__main__":
    test_scenario_1_low_aqi()
    test_scenario_2_moderate_aqi()
    test_scenario_3_high_aqi()
    test_scenario_4_missing_hourly_data()
    test_scenario_5_kids_and_older_adult()
    test_scenario_6_fixed_trips_only()
    test_schedule_non_overlapping_validation()
    print("\nALL 6 GOAL ENGINE SCENARIOS PASSED WITH ZERO ERRORS!")
