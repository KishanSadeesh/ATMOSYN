# Phase 3 Backend Test Suite
import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_health_check():
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["project"] == "Urban Air Guardian"

def test_air_quality_current():
    response = client.get("/api/v1/air-quality/current?lat=28.6139&lon=77.2090")
    assert response.status_code == 200
    data = response.json()
    assert "station" in data
    assert data["station"]["aqi"] > 0
    assert "category" in data["station"]
    assert "pollutants" in data
    assert "hourly_forecast" in data
    assert len(data["hourly_forecast"]) > 0

def test_air_quality_stations():
    response = client.get("/api/v1/air-quality/stations")
    assert response.status_code == 200
    stations = response.json()
    assert isinstance(stations, list)
    assert len(stations) > 0
    assert "station_id" in stations[0]

def test_weather_current():
    response = client.get("/api/v1/weather/current?lat=28.6139&lon=77.2090")
    assert response.status_code == 200
    data = response.json()
    assert "current" in data
    assert "temperature_c" in data["current"]
    assert "humidity_percent" in data["current"]
    assert "hourly" in data
    assert len(data["hourly"]) > 0

def test_routine_generation_and_task_toggle():
    questionnaire_payload = {
        "activities": [
            {
                "id": "act_1",
                "name": "Morning Walking",
                "category": "Outdoor",
                "preferred_time_slot": "Early Morning (5-8 AM)",
                "duration_minutes": 45,
                "is_flexible": True,
                "custom_notes": "Prefer parks if possible"
            },
            {
                "id": "act_2",
                "name": "Commute to Office",
                "category": "Travel",
                "preferred_time_slot": "Morning (8-11 AM)",
                "duration_minutes": 60,
                "is_flexible": False,
                "custom_notes": "Fixed office arrival at 9:30 AM"
            },
            {
                "id": "act_3",
                "name": "Working from Home",
                "category": "Indoor",
                "preferred_time_slot": "Afternoon (11 AM-3 PM)",
                "duration_minutes": 180,
                "is_flexible": True,
                "custom_notes": None
            }
        ],
        "household": {
            "members": ["Myself", "Child (3 years)", "Mother (68 years)"],
            "has_children_under_5": True,
            "has_children_5_to_12": False,
            "has_teenagers": False,
            "has_adults": True,
            "has_elderly": True,
            "has_asthma": True,
            "has_respiratory_condition": False,
            "has_pollution_sensitivity": True,
            "is_pregnant": False
        },
        "indoor_facilities": {
            "has_hepa_purifier": True,
            "has_ac": True,
            "has_exhaust_fan": True,
            "has_kitchen_chimney": False,
            "has_ventilation": True,
            "can_open_windows": True,
            "has_plants": True,
            "none_of_above": False,
            "not_sure": False
        },
        "location": {
            "location_name": "Anand Vihar, Delhi",
            "latitude": 28.6508,
            "longitude": 77.3153,
            "station_id": "DEL001",
            "station_name": "Anand Vihar, Delhi"
        },
        "additional_preferences": "Need to pick up medicine in the evening."
    }

    # 1. Generate Routine
    resp = client.post("/api/v1/agent/generate-routine", json=questionnaire_payload)
    assert resp.status_code == 200, f"Error: {resp.text}"
    routine = resp.json()
    assert "routine_id" in routine
    assert len(routine["tasks"]) == 3
    assert routine["aqi_context"]["value"] > 0
    assert "weather_context" in routine
    assert len(routine["important_notes"]) > 0

    routine_id = routine["routine_id"]
    task_id = routine["tasks"][0]["task_id"]

    # 2. Get saved routine by ID
    get_resp = client.get(f"/api/v1/routines/{routine_id}")
    assert get_resp.status_code == 200
    assert get_resp.json()["routine_id"] == routine_id

    # 3. Toggle task completion
    toggle_resp = client.put(f"/api/v1/routines/{routine_id}/tasks/{task_id}", json={"is_completed": True})
    assert toggle_resp.status_code == 200
    updated_routine = toggle_resp.json()
    matching_task = next(t for t in updated_routine["tasks"] if t["task_id"] == task_id)
    assert matching_task["is_completed"] is True

def test_chat_assistant():
    chat_payload = {
        "query": "Is it safe to go for a run right now?",
        "context": {
            "aqi": {"value": 240, "category": "Poor"},
            "location": "Delhi"
        }
    }
    resp = client.post("/api/v1/agent/chat", json=chat_payload)
    assert resp.status_code == 200
    data = resp.json()
    assert "answer" in data
    assert len(data["answer"]) > 10

if __name__ == "__main__":
    print("Running Phase 3 Test Suite...")
    test_health_check()
    print("✓ Health check passed")
    test_air_quality_current()
    print("✓ Air quality current endpoint passed")
    test_air_quality_stations()
    print("✓ Air quality stations endpoint passed")
    test_weather_current()
    print("✓ Weather current endpoint passed")
    test_routine_generation_and_task_toggle()
    print("✓ AI routine generation & task toggle passed")
    test_chat_assistant()
    print("✓ AI Chat Assistant endpoint passed")
    print("\nALL PHASE 3 BACKEND TESTS PASSED SUCCESSFULLY! (6/6)")

