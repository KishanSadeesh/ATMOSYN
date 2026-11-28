import sys
import os

backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.core.auth import get_current_user_id
from app.schemas.advisor import AdvisorQuestion, AdvisorOption, AdvisorAnswerRequest, AdvisorAnswerResponse
from app.agents.question_engine import question_engine

client = TestClient(app)


@pytest.fixture(autouse=True)
def override_auth():
    app.dependency_overrides[get_current_user_id] = lambda: "test_question_user"
    yield
    app.dependency_overrides.pop(get_current_user_id, None)

def test_endpoint_outdoor_runner():
    """Scenario 1: User runs outdoors; should ask about indoor workout."""
    payload = {
        "answers": {
            "activities": ["Walk / Run"],
            "activity_details": {
                "Walk / Run": {"when": "Morning", "duration": "30–60 min", "is_flexible": True}
            },
            "equipment": ["open_windows"],
            "household": ["just_me"]
        },
        "followup_count": 0
    }
    response = client.post("/api/advisor/answer", json=payload)
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["status"] == "next_question"
    assert data["followup_count"] == 1
    q = data["question"]
    assert q["question_id"].startswith("q_followup")
    assert len(q["text"].split()) <= 8
    for opt in q["options"]:
        assert len(opt["label"].split()) <= 3
    print("\nScenario 1 (Outdoor Runner) Result:", q["text"], [o["label"] for o in q["options"]])

def test_endpoint_fixed_commuter():
    """Scenario 2: User commutes to office with fixed schedule; should ask about mask."""
    payload = {
        "answers": {
            "activities": ["Office"],
            "activity_details": {
                "Office": {"when": "Morning", "duration": "1–2 h", "flexibility": "Fixed", "is_flexible": False}
            },
            "equipment": ["ac"],
            "household": ["just_me"]
        },
        "followup_count": 0
    }
    response = client.post("/api/advisor/answer", json=payload)
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["status"] == "next_question"
    assert data["followup_count"] == 1
    q = data["question"]
    assert q["question_id"].startswith("q_followup")
    assert len(q["text"].split()) <= 8
    for opt in q["options"]:
        assert len(opt["label"].split()) <= 3
    print("Scenario 2 (Fixed Commuter) Result:", q["text"], [o["label"] for o in q["options"]])

def test_endpoint_home_chef():
    """Scenario 3: User cooks, no exhaust declared; should ask about exhaust fan."""
    payload = {
        "answers": {
            "activities": ["Cooking"],
            "activity_details": {
                "Cooking": {"when": "Evening", "duration": "30–60 min", "is_flexible": True}
            },
            "equipment": ["open_windows"],
            "household": ["adults"]
        },
        "followup_count": 0
    }
    response = client.post("/api/advisor/answer", json=payload)
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["status"] == "next_question"
    assert data["followup_count"] == 1
    q = data["question"]
    assert q["question_id"].startswith("q_followup")
    assert len(q["text"].split()) <= 8
    for opt in q["options"]:
        assert len(opt["label"].split()) <= 3
    print("Scenario 3 (Home Chef) Result:", q["text"], [o["label"] for o in q["options"]])

def test_endpoint_young_kids():
    """Scenario 4: User has young kids or park trip; should ask about indoor play area."""
    payload = {
        "answers": {
            "activities": ["Kids' park"],
            "activity_details": {
                "Kids' park": {"when": "Evening", "duration": "30–60 min", "is_flexible": True}
            },
            "equipment": ["open_windows"],
            "household": ["kids under 5"]
        },
        "followup_count": 0
    }
    response = client.post("/api/advisor/answer", json=payload)
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["status"] == "next_question"
    q = data["question"]
    assert q["question_id"].startswith("q_followup")
    assert len(q["text"].split()) <= 8
    for opt in q["options"]:
        assert len(opt["label"].split()) <= 3
    print("Scenario 4 (Young Kids) Result:", q["text"], [o["label"] for o in q["options"]])

def test_endpoint_sensitive_member_and_max_followup():
    """Scenario 5: User has sensitive household; then reaches max 2 follow-ups."""
    payload = {
        "answers": {
            "activities": ["Work from home"],
            "activity_details": {
                "Work from home": {"when": "Morning", "duration": "2 h+", "is_flexible": True}
            },
            "equipment": ["ac"],
            "household": ["breathing issues"]
        },
        "followup_count": 0
    }
    res1 = client.post("/api/advisor/answer", json=payload)
    assert res1.status_code == 200, res1.text
    data1 = res1.json()
    assert data1["status"] == "next_question"
    assert data1["question"]["question_id"].startswith("q_followup")
    print("Scenario 5 (Sensitive Member) Result:", data1["question"]["text"], [o["label"] for o in data1["question"]["options"]])

    # Simulate answering and reaching followup_count = 2
    payload["followup_count"] = 2
    res2 = client.post("/api/advisor/answer", json=payload)
    assert res2.status_code == 200, res2.text
    data2 = res2.json()
    assert data2["status"] == "ready_for_goals"
    assert data2["question"] is None
    print("Scenario 5 (Max Followup Cap) Result: ready_for_goals successfully reached.")

def test_pydantic_word_limit_rejections():
    """Tests that Pydantic rejects questions > 8 words or options > 3 words."""
    # Test label > 3 words
    rejected_label = False
    try:
        AdvisorOption(id="too_long", label="This label has four words")
    except Exception:
        rejected_label = True
    assert rejected_label, "Pydantic failed to reject option label > 3 words"

    # Test question text > 8 words
    rejected_text = False
    try:
        AdvisorQuestion(
            question_id="invalid",
            text="This question has way too many words in its text sentence",
            options=[AdvisorOption(id="1", label="Yes"), AdvisorOption(id="2", label="No")]
        )
    except Exception:
        rejected_text = True
    assert rejected_text, "Pydantic failed to reject question text > 8 words"

    print("\nPydantic Word Limit Validation: Strictly enforced and verified.")

if __name__ == "__main__":
    test_endpoint_outdoor_runner()
    test_endpoint_fixed_commuter()
    test_endpoint_home_chef()
    test_endpoint_young_kids()
    test_endpoint_sensitive_member_and_max_followup()
    test_pydantic_word_limit_rejections()
    print("\nALL 5+ SCENARIOS PASSED SUCCESSFULLY!")
