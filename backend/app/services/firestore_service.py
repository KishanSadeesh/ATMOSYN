"""
Firestore persistence service for Urban Air Guardian.

Collections (from decisions.md):
  - users        — userId, createdAt, preferredLocation
  - profiles     — userId, household, equipment
  - advisor_sessions — sessionId, userId, date, state, currentStep, answers, etc.
  - daily_goals  — goalId, sessionId, userId, date, title, startTime, etc.

Falls back to local JSON file when Firebase is not configured (dev mode).
"""
import os
import json
import logging
from pathlib import Path
from typing import Dict, Any, List, Optional
from datetime import datetime, timezone, date

logger = logging.getLogger(__name__)


class FirestoreService:
    def __init__(self):
        self.db = None
        self._init_firebase()

        # Local JSON persistence for development / offline fallback
        if os.environ.get("VERCEL"):
            self.data_dir = Path("/tmp/urban-air-data")
        else:
            self.data_dir = Path("backend/data")
        try:
            self.data_dir.mkdir(parents=True, exist_ok=True)
        except OSError:
            self.data_dir = Path("/tmp/urban-air-data")
            self.data_dir.mkdir(parents=True, exist_ok=True)
        self.store_file = self.data_dir / "datastore.json"
        self._load_local_data()

    def _init_firebase(self):
        try:
            from firebase_admin import firestore
            from app.core.firebase import ensure_firebase_initialized

            if ensure_firebase_initialized():
                self.db = firestore.client()
                logger.info("[Firestore] Connected to Cloud Firestore")
            else:
                self.db = None
        except Exception as e:
            logger.warning(f"[Firestore] Cloud Firestore unavailable, using local store: {e}")
            self.db = None

    def _load_local_data(self):
        default = {
            "users": {},
            "profiles": {},
            "advisor_sessions": {},
            "daily_goals": {},
        }
        if self.store_file.exists():
            try:
                with open(self.store_file, "r", encoding="utf-8") as f:
                    self._local = json.load(f)
                # Ensure all keys exist
                for k in default:
                    self._local.setdefault(k, {})
            except Exception:
                self._local = default
        else:
            self._local = default

    def _save_local(self):
        try:
            with open(self.store_file, "w", encoding="utf-8") as f:
                json.dump(self._local, f, indent=2, default=str)
        except Exception as e:
            logger.error(f"[Firestore] Error saving local store: {e}")

    # ───────── Users ─────────

    async def get_user(self, user_id: str) -> Optional[Dict[str, Any]]:
        if self.db:
            doc = self.db.collection("users").document(user_id).get()
            return doc.to_dict() if doc.exists else None
        return self._local.get("users", {}).get(user_id)

    async def save_user(self, user_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
        data["userId"] = user_id
        if "createdAt" not in data:
            data["createdAt"] = datetime.now(timezone.utc).isoformat()
        if self.db:
            self.db.collection("users").document(user_id).set(data, merge=True)
        self._local.setdefault("users", {})[user_id] = data
        self._save_local()
        return data

    # ───────── Profiles ─────────

    async def get_profile(self, user_id: str) -> Optional[Dict[str, Any]]:
        if self.db:
            doc = self.db.collection("profiles").document(user_id).get()
            return doc.to_dict() if doc.exists else None
        return self._local.get("profiles", {}).get(user_id)

    async def save_profile(self, user_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
        data["userId"] = user_id
        data["updatedAt"] = datetime.now(timezone.utc).isoformat()
        if self.db:
            self.db.collection("profiles").document(user_id).set(data, merge=True)
        self._local.setdefault("profiles", {})[user_id] = data
        self._save_local()
        return data

    # ───────── Advisor Sessions ─────────

    def _session_key(self, user_id: str, date_str: str) -> str:
        return f"{user_id}_{date_str}"

    async def get_advisor_session(self, user_id: str, date_str: str) -> Optional[Dict[str, Any]]:
        key = self._session_key(user_id, date_str)
        if self.db:
            doc = self.db.collection("advisor_sessions").document(key).get()
            return doc.to_dict() if doc.exists else None
        return self._local.get("advisor_sessions", {}).get(key)

    async def save_advisor_session(self, user_id: str, date_str: str, data: Dict[str, Any]) -> Dict[str, Any]:
        key = self._session_key(user_id, date_str)
        data["userId"] = user_id
        data["date"] = date_str
        data["updatedAt"] = datetime.now(timezone.utc).isoformat()
        if self.db:
            self.db.collection("advisor_sessions").document(key).set(data, merge=True)
        self._local.setdefault("advisor_sessions", {})[key] = data
        self._save_local()
        return data

    async def delete_advisor_session(self, user_id: str, date_str: str) -> bool:
        key = self._session_key(user_id, date_str)
        if self.db:
            self.db.collection("advisor_sessions").document(key).delete()
        self._local.get("advisor_sessions", {}).pop(key, None)
        self._save_local()
        return True

    # ───────── Daily Goals ─────────

    async def save_daily_goal(self, goal_data: Dict[str, Any]) -> Dict[str, Any]:
        goal_id = goal_data["goalId"]
        goal_data["updatedAt"] = datetime.now(timezone.utc).isoformat()
        if self.db:
            self.db.collection("daily_goals").document(goal_id).set(goal_data, merge=True)
        self._local.setdefault("daily_goals", {})[goal_id] = goal_data
        self._save_local()
        return goal_data

    async def get_daily_goals(self, user_id: str, date_str: str) -> List[Dict[str, Any]]:
        if self.db:
            docs = (
                self.db.collection("daily_goals")
                .where("userId", "==", user_id)
                .where("date", "==", date_str)
                .stream()
            )
            goals = [d.to_dict() for d in docs]
        else:
            goals = [
                g for g in self._local.get("daily_goals", {}).values()
                if g.get("userId") == user_id and g.get("date") == date_str
            ]
        return sorted(goals, key=lambda g: g.get("startTime", "00:00"))

    async def get_upcoming_goals(self, user_id: str, after_date: str) -> List[Dict[str, Any]]:
        """Get active goals scheduled for dates after `after_date`."""
        if self.db:
            docs = (
                self.db.collection("daily_goals")
                .where("userId", "==", user_id)
                .where("date", ">", after_date)
                .stream()
            )
            goals = [d.to_dict() for d in docs]
        else:
            goals = [
                g for g in self._local.get("daily_goals", {}).values()
                if g.get("userId") == user_id and (g.get("date") or "") > after_date
            ]
        return sorted(goals, key=lambda g: (g.get("date", ""), g.get("startTime", "00:00")))

    async def get_goal(self, goal_id: str) -> Optional[Dict[str, Any]]:
        if self.db:
            doc = self.db.collection("daily_goals").document(goal_id).get()
            return doc.to_dict() if doc.exists else None
        return self._local.get("daily_goals", {}).get(goal_id)

    async def update_goal_status(self, goal_id: str, status: str, completed_at: Optional[str] = None) -> Optional[Dict[str, Any]]:
        goal = await self.get_goal(goal_id)
        if not goal:
            return None
        goal["status"] = status
        if completed_at:
            goal["completedAt"] = completed_at
        elif status == "done":
            goal["completedAt"] = datetime.now(timezone.utc).isoformat()
        else:
            goal.pop("completedAt", None)
        return await self.save_daily_goal(goal)

    async def delete_goals_for_session(self, user_id: str, date_str: str, session_id: str) -> int:
        """Delete goals from a specific session (for Start Over). Returns count deleted."""
        goals = await self.get_daily_goals(user_id, date_str)
        count = 0
        for g in goals:
            if g.get("sessionId") == session_id:
                gid = g["goalId"]
                if self.db:
                    self.db.collection("daily_goals").document(gid).delete()
                self._local.get("daily_goals", {}).pop(gid, None)
                count += 1
        if count:
            self._save_local()
        return count

    # ───────── Goal History (for personalization) ─────────

    async def get_goal_history(self, user_id: str, limit: int = 50) -> List[Dict[str, Any]]:
        """Get recent goal history for personalization (past Add/Skip/Done)."""
        if self.db:
            docs = (
                self.db.collection("daily_goals")
                .where("userId", "==", user_id)
                .limit(limit)
                .stream()
            )
            goals = [d.to_dict() for d in docs]
            goals.sort(key=lambda g: g.get("date", ""), reverse=True)
            return goals[:limit]
        all_goals = [
            g for g in self._local.get("daily_goals", {}).values()
            if g.get("userId") == user_id
        ]
        all_goals.sort(key=lambda g: g.get("date", ""), reverse=True)
        return all_goals[:limit]


firestore_service = FirestoreService()
