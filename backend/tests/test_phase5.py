# Phase 5 Test Suite - Data Persistence & Environmental API Expansion
import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

def test_user_profile_crud():
    # 1. Fetch user profile
    r1 = client.get("/api/v1/users/me")
    assert r1.status_code == 200
    user = r1.json()
    assert "user_id" in user
    assert "preferred_location" in user

    # 2. Update user profile
    r2 = client.put("/api/v1/users/me", json={"name": "Kishan S", "preferred_location": "Bandra, Mumbai"})
    assert r2.status_code == 200
    updated = r2.json()
    assert updated["name"] == "Kishan S"
    assert updated["preferred_location"] == "Bandra, Mumbai"

def test_household_profile_crud():
    # 1. Fetch household profile
    r1 = client.get("/api/v1/households")
    assert r1.status_code == 200
    data = r1.json()
    assert "members" in data

    # 2. Update household profile
    r2 = client.put("/api/v1/households", json={
        "members": ["Myself", "Child (4 yrs)", "Senior (70 yrs)"],
        "special_considerations": ["Asthma", "High sensitivity to dust"],
        "available_indoor_equipment": ["HEPA purifier", "Kitchen chimney"],
        "preferences": "Avoid early morning walks"
    })
    assert r2.status_code == 200
    saved = r2.json()
    assert len(saved["members"]) == 3
    assert "Asthma" in saved["special_considerations"]

def test_expanded_stations_and_regional_telemetry():
    # 1. List stations
    r = client.get("/api/v1/air-quality/stations")
    assert r.status_code == 200
    stations = r.json()
    assert len(stations) >= 10 # Delhi, Mumbai, Bengaluru, Pune, Lucknow, etc.

    # 2. Query station telemetry for Bengaluru
    r_blr = client.get("/api/v1/air-quality/current?lat=12.9166&lon=77.6101")
    assert r_blr.status_code == 200
    data_blr = r_blr.json()
    assert "Bengaluru" in data_blr["station"]["station_name"] or "BLR" in data_blr["station"]["station_id"]
    assert data_blr["station"]["aqi"] > 0
    assert data_blr["station"]["category"] in ["Good", "Satisfactory", "Moderate"]

    # 3. Query station telemetry for Delhi (Anand Vihar)
    r_del = client.get("/api/v1/air-quality/current?lat=28.6508&lon=77.3153")
    assert r_del.status_code == 200
    data_del = r_del.json()
    assert data_del["station"]["aqi"] >= 150 # Indo-Gangetic basin particulate levels

def test_persistent_routine_storage():
    # Submit a routine
    payload = {
        "activities": [
            {
                "id": "act_p5_1",
                "name": "Evening Jogging",
                "category": "Outdoor",
                "preferred_time_slot": "Evening (3-6 PM)",
                "duration_minutes": 30,
                "is_flexible": True
            }
        ],
        "household": {
            "members": ["Myself"],
            "has_children_under_5": False,
            "has_children_5_to_12": False,
            "has_teenagers": False,
            "has_adults": True,
            "has_elderly": False,
            "has_asthma": False,
            "has_respiratory_condition": False,
            "has_pollution_sensitivity": False,
            "is_pregnant": False
        },
        "indoor_facilities": {
            "has_hepa_purifier": True,
            "has_ac": True,
            "has_exhaust_fan": False,
            "has_kitchen_chimney": False,
            "has_ventilation": True,
            "can_open_windows": True,
            "has_plants": False,
            "none_of_above": False,
            "not_sure": False
        },
        "location": {
            "location_name": "Bandra, Mumbai",
            "latitude": 19.0596,
            "longitude": 72.8295,
            "station_id": "MUM001",
            "station_name": "Bandra, Mumbai"
        }
    }

    gen_res = client.post("/api/v1/agent/generate-routine", json=payload)
    assert gen_res.status_code == 200
    routine = gen_res.json()
    r_id = routine["routine_id"]
    t_id = routine["tasks"][0]["task_id"]

    # Verify listing routines returns it
    list_res = client.get("/api/v1/routines")
    assert list_res.status_code == 200
    ids = [r["routine_id"] for r in list_res.json()]
    assert r_id in ids

    # Toggle task status
    update_res = client.put(f"/api/v1/routines/{r_id}/tasks/{t_id}", json={"is_completed": True})
    assert update_res.status_code == 200
    assert update_res.json()["tasks"][0]["is_completed"] is True

    # Re-fetch routine by ID to verify persistence
    fetch_res = client.get(f"/api/v1/routines/{r_id}")
    assert fetch_res.status_code == 200
    assert fetch_res.json()["tasks"][0]["is_completed"] is True

if __name__ == "__main__":
    print("Running Phase 5 Environmental APIs & Persistence Test Suite...")
    test_user_profile_crud()
    print("✓ User profile CRUD passed")
    test_household_profile_crud()
    print("✓ Household profile CRUD passed")
    test_expanded_stations_and_regional_telemetry()
    print("✓ Expanded stations & regional telemetry passed")
    test_persistent_routine_storage()
    print("✓ Persistent routine storage & task toggle passed")
    print("\nALL PHASE 5 TESTS PASSED SUCCESSFULLY! (4/4)")
