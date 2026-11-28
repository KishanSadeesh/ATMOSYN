"""
Module 7 Tests — Auth & Persistence

Tests:
1. Session lifecycle: not_started -> asking -> reviewing_goals -> completed
2. Leave & return mid-questions and mid-goals (Continue resumes exact step)
3. Start over clears today's session & goals, preserves previous-day history
4. New day starts fresh (expired previous-day session treated as not_started)
5. Today's goals persistence & checkbox done/undo toggle
6. Cross-user isolation (403 on another user's goal)
7. Profile get/put for "Same as before?" reuse
8. Auth token rejection when Firebase app is active and token is missing/invalid
"""
import pytest
from datetime import date, timedelta
from fastapi.testclient import TestClient
from unittest.mock import patch

from app.main import app
from app.core.auth import get_current_user_id
from app.services.firestore_service import FirestoreService


@pytest.fixture
def isolated_store(tmp_path, monkeypatch):
    """Use an isolated temporary local store for each test."""
    svc = FirestoreService.__new__(FirestoreService)
    svc.db = None
    svc.data_dir = tmp_path
    svc.store_file = tmp_path / "datastore.json"
    svc._local = {
        "users": {},
        "profiles": {},
        "advisor_sessions": {},
        "daily_goals": {},
    }

    # Patch firestore_service everywhere it's imported
    import app.services.firestore_service as fs_mod
    import app.api.v1.endpoints.advisor as advisor_ep
    import app.api.v1.endpoints.goals as goals_ep
    import app.api.v1.endpoints.profile as profile_ep

    monkeypatch.setattr(fs_mod, "firestore_service", svc)
    monkeypatch.setattr(advisor_ep, "firestore_service", svc)
    monkeypatch.setattr(goals_ep, "firestore_service", svc)
    monkeypatch.setattr(profile_ep, "firestore_service", svc)
    return svc


@pytest.fixture
def client(isolated_store):
    app.dependency_overrides[get_current_user_id] = lambda: "user_a"
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def test_session_lifecycle_and_resume(client):
    # 1. Initially not_started
    res = client.get("/api/v1/advisor/session")
    assert res.status_code == 200
    assert res.json()["state"] == "not_started"

    # 2. Start session -> asking
    res = client.post("/api/v1/advisor/start", json={})
    assert res.status_code == 200
    data = res.json()
    assert data["state"] == "asking"
    assert data["currentStep"] == "activities"
    session_id = data["sessionId"]
    assert session_id

    # 3. Save activities answer -> leave mid-questions & return
    res = client.post(
        "/api/v1/advisor/answer",
        json={
            "currentStep": "activity_details",
            "currentActivityIndex": 1,
            "selectedActivities": ["Walk / Run", "Office"],
            "activityDetails": {
                "Walk / Run": {"when": "Morning", "duration": "30–60", "can_move": "Can move"}
            },
            "followupCount": 0,
        },
    )
    assert res.status_code == 200

    # Simulate returning later
    res = client.get("/api/v1/advisor/session")
    assert res.status_code == 200
    resumed = res.json()
    assert resumed["state"] == "asking"
    assert resumed["currentStep"] == "activity_details"
    assert resumed["currentActivityIndex"] == 1
    assert resumed["selectedActivities"] == ["Walk / Run", "Office"]

    # 4. Save generated goals -> reviewing_goals
    sample_goals = [
        {
            "goal_id": "g_001",
            "title": "Indoor workout",
            "start_time": "07:30",
            "duration_minutes": 30,
            "place_type": "indoor",
            "linked_activity": "Walk / Run",
            "reason": "Outdoor air is High.",
            "tips": ["Keep windows closed."],
            "priority": "high",
        },
        {
            "goal_id": "g_002",
            "title": "Mask for commute",
            "start_time": "09:00",
            "duration_minutes": 30,
            "place_type": "outdoor_essential",
            "linked_activity": "Office",
            "reason": "Essential trip during moderate air.",
            "tips": ["Wear N95 mask."],
            "priority": "high",
        },
    ]
    res = client.post(
        "/api/v1/advisor/goals/save",
        json={"goals": sample_goals, "aqiSnapshot": {"aqi": 210, "band": "High"}},
    )
    assert res.status_code == 200
    assert res.json()["state"] == "reviewing_goals"

    # 5. Add first goal -> leave mid-goals & return
    res = client.post(
        "/api/v1/advisor/goals/g_001/decision",
        json={
            "decision": "added",
            "modified_start_time": "08:00",
            "current_goal_index": 0,
            "total_goals": 2,
        },
    )
    assert res.status_code == 200
    assert res.json()["session_state"] == "reviewing_goals"

    res = client.get("/api/v1/advisor/session")
    assert res.json()["state"] == "reviewing_goals"
    assert res.json()["goalDecisions"] == {"g_001": "added"}

    # 6. Skip second goal -> completed
    res = client.post(
        "/api/v1/advisor/goals/g_002/decision",
        json={
            "decision": "skipped",
            "current_goal_index": 1,
            "total_goals": 2,
        },
    )
    assert res.status_code == 200
    assert res.json()["session_state"] == "completed"

    # 7. Today's goals shows only g_001 with modified startTime 08:00
    res = client.get("/api/v1/goals/today")
    assert res.status_code == 200
    goals_data = res.json()
    assert goals_data["total_count"] == 1
    assert goals_data["goals"][0]["goalId"] == "g_001"
    assert goals_data["goals"][0]["startTime"] == "08:00"
    assert goals_data["goals"][0]["status"] == "added"

    # 8. Toggle goal done / undo
    res = client.put("/api/v1/goals/g_001", json={"status": "done"})
    assert res.status_code == 200
    assert res.json()["status"] == "done"
    assert res.json()["completedAt"] is not None

    res = client.get("/api/v1/goals/today")
    assert res.json()["completed_count"] == 1

    res = client.put("/api/v1/goals/g_001", json={"status": "added"})
    assert res.status_code == 200
    assert res.json()["status"] == "added"


def test_start_over_and_next_day_history(client, isolated_store):
    today = date.today().isoformat()
    yesterday = (date.today() - timedelta(days=1)).isoformat()

    # Seed a previous-day goal in history
    isolated_store._local["daily_goals"]["g_old"] = {
        "goalId": "g_old",
        "sessionId": "session_old",
        "userId": "user_a",
        "date": yesterday,
        "title": "Old goal",
        "startTime": "08:00",
        "durationMinutes": 20,
        "status": "done",
    }

    # Start today's session and add a goal
    client.post("/api/v1/advisor/start", json={})
    client.post(
        "/api/v1/advisor/goals/save",
        json={
            "goals": [
                {
                    "goal_id": "g_today",
                    "title": "Today goal",
                    "start_time": "10:00",
                    "duration_minutes": 25,
                    "place_type": "indoor",
                    "reason": "Keep indoor.",
                    "tips": [],
                    "priority": "medium",
                }
            ]
        },
    )
    client.post(
        "/api/v1/advisor/goals/g_today/decision",
        json={"decision": "added", "current_goal_index": 0, "total_goals": 1},
    )
    assert client.get("/api/v1/goals/today").json()["total_count"] == 1

    # Start over -> clears today's session and today's goals, keeps yesterday's goal
    res = client.post("/api/v1/advisor/start", json={})
    assert res.status_code == 200
    assert res.json()["state"] == "asking"
    assert client.get("/api/v1/goals/today").json()["total_count"] == 0
    assert "g_old" in isolated_store._local["daily_goals"]


def test_new_day_returns_not_started(client, isolated_store):
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    isolated_store._local["advisor_sessions"][f"user_a_{yesterday}"] = {
        "sessionId": "session_prev",
        "userId": "user_a",
        "date": yesterday,
        "state": "completed",
    }
    res = client.get("/api/v1/advisor/session")
    assert res.status_code == 200
    assert res.json()["state"] == "not_started"
    assert res.json()["date"] == date.today().isoformat()


def test_cross_user_isolation(isolated_store):
    # User A creates a goal
    app.dependency_overrides[get_current_user_id] = lambda: "user_a"
    with TestClient(app) as client_a:
        client_a.post("/api/v1/advisor/start", json={})
        client_a.post(
            "/api/v1/advisor/goals/save",
            json={
                "goals": [
                    {
                        "goal_id": "g_a1",
                        "title": "User A goal",
                        "start_time": "09:00",
                        "duration_minutes": 15,
                        "place_type": "indoor",
                        "reason": "Private.",
                        "tips": [],
                        "priority": "low",
                    }
                ]
            },
        )
        client_a.post(
            "/api/v1/advisor/goals/g_a1/decision",
            json={"decision": "added", "current_goal_index": 0, "total_goals": 1},
        )

    # User B cannot see or modify User A's goal
    app.dependency_overrides[get_current_user_id] = lambda: "user_b"
    with TestClient(app) as client_b:
        assert client_b.get("/api/v1/goals/today").json()["total_count"] == 0
        res = client_b.put("/api/v1/goals/g_a1", json={"status": "done"})
        assert res.status_code == 403

    app.dependency_overrides.clear()


def test_profile_reuse(client):
    res = client.get("/api/v1/profile")
    assert res.status_code == 200
    assert res.json()["household"] == []

    res = client.put(
        "/api/v1/profile",
        json={"household": ["young_kids"], "equipment": ["air_purifier"]},
    )
    assert res.status_code == 200
    assert res.json()["household"] == ["young_kids"]
    assert res.json()["equipment"] == ["air_purifier"]

    res = client.get("/api/v1/profile")
    assert res.json()["household"] == ["young_kids"]
    assert res.json()["equipment"] == ["air_purifier"]


def test_auth_rejects_missing_token_when_firebase_enabled(isolated_store):
    app.dependency_overrides.clear()
    with patch("firebase_admin._apps", ["mock_app"]), patch(
        "app.core.auth._ensure_firebase_initialized"
    ):
        with TestClient(app) as unauth_client:
            res = unauth_client.get("/api/v1/advisor/session")
            assert res.status_code == 401
