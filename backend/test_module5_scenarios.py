import sys
import os
import json
import asyncio

backend_dir = os.path.dirname(os.path.abspath(__file__))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app.agents.goal_engine import goal_engine
from app.schemas.advisor import GoalGenerateRequest

def print_separator(title: str):
    print("\n" + "=" * 70)
    print(f" {title}")
    print("=" * 70)

async def run_scenario_1_low_aqi():
    print_separator("SCENARIO 1: LOW AQI (Outdoor allowed at best hour)")
    req = GoalGenerateRequest(
        answers={
            "activities": ["Walk / Run", "Cooking"],
            "activity_details": {
                "Walk / Run": {"when": "Morning", "duration": "30–60 min", "can_move": "Flexible"}
            },
            "equipment": ["Air purifier", "Exhaust fan"],
            "household": ["Just me"]
        },
        current_aqi={"aqi": 38, "category": "Good", "band": "Low"},
        hourly_aqi=[
            {"time": "2026-11-28T06:00:00+05:30", "aqi": 45, "band": "Low", "kind": "forecast"},
            {"time": "2026-11-28T07:00:00+05:30", "aqi": 30, "band": "Low", "kind": "forecast"},
            {"time": "2026-11-28T08:00:00+05:30", "aqi": 35, "band": "Low", "kind": "forecast"}
        ],
        current_weather={"temperature": 23, "condition": "Sunny"},
        hourly_weather=[],
        is_winter=False
    )
    res = await goal_engine.generate_goals(req)
    for g in res.goals:
        print(f"[{g.start_time} - {g.duration_minutes}m] ({g.place_type}) {g.title}")
        print(f"   Reason: {g.reason}")
        print(f"   Tips: {g.tips}")
    print(f"Total: {res.total_goals} goals | Indoor: {res.indoor_count} | Outdoor: {res.outdoor_count}")
    assert any(g.place_type == "outdoor_best_hour" for g in res.goals), "Should allow outdoor at best hour"
    assert res.is_hourly_available is True
    return res

async def run_scenario_2_moderate_aqi():
    print_separator("SCENARIO 2: MODERATE AQI (Indoor alternatives)")
    req = GoalGenerateRequest(
        answers={
            "activities": ["Cycling", "Work from home"],
            "activity_details": {
                "Cycling": {"when": "Morning", "duration": "30–60 min", "can_move": "Flexible"}
            },
            "equipment": ["Air purifier", "Openable windows"],
            "household": ["Just me"]
        },
        current_aqi={"aqi": 145, "category": "Moderate", "band": "Moderate"},
        hourly_aqi=[
            {"time": "2026-11-28T07:00:00+05:30", "aqi": 160, "band": "Moderate", "kind": "forecast"},
            {"time": "2026-11-28T14:00:00+05:30", "aqi": 130, "band": "Moderate", "kind": "forecast"}
        ],
        is_winter=False
    )
    res = await goal_engine.generate_goals(req)
    for g in res.goals:
        print(f"[{g.start_time} - {g.duration_minutes}m] ({g.place_type}) {g.title}")
        print(f"   Reason: {g.reason}")
        print(f"   Tips: {g.tips}")
    print(f"Total: {res.total_goals} goals | Indoor: {res.indoor_count} | Outdoor: {res.outdoor_count}")
    assert all(g.place_type == "indoor" for g in res.goals if "cycling" in (g.linked_activity or "").lower() or "workout" in g.title.lower()), "Moderate AQI should offer indoor alternatives"
    return res

async def run_scenario_3_high_aqi():
    print_separator("SCENARIO 3: HIGH AQI (Severe/High, strictly indoor-first)")
    req = GoalGenerateRequest(
        answers={
            "activities": ["Walk / Run", "Cleaning"],
            "activity_details": {
                "Walk / Run": {"when": "Morning", "duration": "15–30 min", "can_move": "Flexible"}
            },
            "equipment": ["Air purifier"],
            "household": ["Just me"]
        },
        current_aqi={"aqi": 295, "category": "Poor", "band": "High"},
        hourly_aqi=[
            {"time": "2026-11-28T07:00:00+05:30", "aqi": 310, "band": "High", "kind": "forecast"},
            {"time": "2026-11-28T12:00:00+05:30", "aqi": 280, "band": "High", "kind": "forecast"}
        ],
        is_winter=True
    )
    res = await goal_engine.generate_goals(req)
    for g in res.goals:
        print(f"[{g.start_time} - {g.duration_minutes}m] ({g.place_type}) {g.title}")
        print(f"   Reason: {g.reason}")
        print(f"   Tips: {g.tips}")
    print(f"Total: {res.total_goals} goals | Indoor: {res.indoor_count} | Outdoor: {res.outdoor_count}")
    assert any("purifier" in g.title.lower() or "purifier" in (g.linked_activity or "").lower() for g in res.goals)
    return res

async def run_scenario_4_missing_hourly():
    print_separator("SCENARIO 4: MISSING HOURLY DATA (No invented times)")
    req = GoalGenerateRequest(
        answers={
            "activities": ["Walk / Run", "Work from home"],
            "equipment": ["Openable windows"],
            "household": ["Just me"]
        },
        current_aqi={"aqi": 60, "category": "Satisfactory", "band": "Low"},
        hourly_aqi=[],  # Empty hourly forecast!
        is_winter=False
    )
    res = await goal_engine.generate_goals(req)
    for g in res.goals:
        print(f"[{g.start_time} - {g.duration_minutes}m] ({g.place_type}) {g.title}")
        print(f"   Reason: {g.reason}")
        print(f"   Tips: {g.tips}")
    print(f"Total: {res.total_goals} goals | Is Hourly Available: {res.is_hourly_available}")
    assert res.is_hourly_available is False
    assert any("unavailable" in g.reason.lower() for g in res.goals)
    return res

async def run_scenario_5_kids_and_older_adult():
    print_separator("SCENARIO 5: HOUSEHOLD WITH KIDS & OLDER ADULT (Sensitive care)")
    req = GoalGenerateRequest(
        answers={
            "activities": ["Kids' park", "Work from home", "Cooking"],
            "equipment": ["Air purifier", "Exhaust fan"],
            "household": ["Kids under 5", "Older adults", "Breathing issues"]
        },
        current_aqi={"aqi": 210, "category": "Poor", "band": "High"},
        hourly_aqi=[
            {"time": "2026-11-28T16:00:00+05:30", "aqi": 220, "band": "High", "kind": "forecast"}
        ],
        is_winter=True
    )
    res = await goal_engine.generate_goals(req)
    for g in res.goals:
        print(f"[{g.start_time} - {g.duration_minutes}m] ({g.place_type}) {g.title}")
        print(f"   Reason: {g.reason}")
        print(f"   Tips: {g.tips}")
    print(f"Total: {res.total_goals} goals | Indoor: {res.indoor_count} | Outdoor: {res.outdoor_count}")
    assert all("completely safe" not in g.reason.lower() for g in res.goals)
    return res

async def run_scenario_6_only_fixed_trips():
    print_separator("SCENARIO 6: ONLY FIXED TRIPS (Office, Hospital - never cancelled)")
    req = GoalGenerateRequest(
        answers={
            "activities": ["Office", "Hospital / Clinic"],
            "activity_details": {
                "Office": {"when": "Morning", "duration": "1–2 h", "can_move": "Fixed"},
                "Hospital / Clinic": {"when": "Afternoon", "duration": "15–30 min", "can_move": "Fixed"}
            },
            "equipment": ["Air purifier"],
            "household": ["Just me"]
        },
        current_aqi={"aqi": 240, "category": "Poor", "band": "High"},
        hourly_aqi=[
            {"time": "2026-11-28T09:00:00+05:30", "aqi": 250, "band": "High", "kind": "forecast"}
        ],
        is_winter=True
    )
    res = await goal_engine.generate_goals(req)
    for g in res.goals:
        print(f"[{g.start_time} - {g.duration_minutes}m] ({g.place_type}) {g.title}")
        print(f"   Reason: {g.reason}")
        print(f"   Tips: {g.tips}")
    print(f"Total: {res.total_goals} goals | Indoor: {res.indoor_count} | Outdoor: {res.outdoor_count}")
    # Verify fixed trips are NOT cancelled
    essential_goals = [g for g in res.goals if g.place_type == "outdoor_essential"]
    assert len(essential_goals) >= 1, "Fixed essential trips must NEVER be cancelled, must have precautions"
    assert any("mask" in tip.lower() for g in essential_goals for tip in g.tips), "Essential trips must provide safety precaution tips like masks"
    return res

async def main():
    print("RUNNING ALL 6 MODULE 5 GOAL ENGINE SCENARIOS...")
    await run_scenario_1_low_aqi()
    await run_scenario_2_moderate_aqi()
    await run_scenario_3_high_aqi()
    await run_scenario_4_missing_hourly()
    await run_scenario_5_kids_and_older_adult()
    await run_scenario_6_only_fixed_trips()
    print("\n" + "=" * 70)
    print("ALL 6 SCENARIOS COMPLETED & VALIDATED SUCCESSFULLY!")
    print("=" * 70)

if __name__ == "__main__":
    asyncio.run(main())
