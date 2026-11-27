import os
import json
from pathlib import Path
from typing import Dict, Any, List, Optional
from datetime import datetime, timezone
from app.core.config import settings

class FirestoreService:
    """
    Manages persistence in Firestore Cloud Database matching collection schemas:
    - users
    - households
    - activity_preferences
    - daily_routines
    - routine_task_status
    
    Includes resilient local storage persistence for reliable development & offline testing.
    """

    def __init__(self):
        self.db = None
        self._init_firebase()
        
        # Local JSON persistence directory for development/fallback
        self.data_dir = Path("backend/data")
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.store_file = self.data_dir / "datastore.json"
        self._load_local_data()

    def _init_firebase(self):
        try:
            import firebase_admin
            from firebase_admin import credentials, firestore

            if not firebase_admin._apps:
                cred_path = settings.FIREBASE_SERVICE_ACCOUNT_PATH
                if cred_path and os.path.exists(cred_path):
                    cred = credentials.Certificate(cred_path)
                    firebase_admin.initialize_app(cred)
                    self.db = firestore.client()
                    print("[FirestoreService] Connected to Cloud Firestore via Service Account Certificate")
                elif settings.FIREBASE_PROJECT_ID:
                    firebase_admin.initialize_app(options={'projectId': settings.FIREBASE_PROJECT_ID})
                    self.db = firestore.client()
                    print(f"[FirestoreService] Initialized Firebase with Project ID: {settings.FIREBASE_PROJECT_ID}")
        except Exception as e:
            print(f"[FirestoreService] Cloud Firestore not mounted, using persistent local store: {e}")
            self.db = None

    def _load_local_data(self):
        if self.store_file.exists():
            try:
                with open(self.store_file, "r", encoding="utf-8") as f:
                    self._local_data = json.load(f)
            except Exception:
                self._local_data = {"users": {}, "households": {}, "daily_routines": {}, "routine_task_status": {}}
        else:
            self._local_data = {"users": {}, "households": {}, "daily_routines": {}, "routine_task_status": {}}

    def _save_local_data(self):
        try:
            with open(self.store_file, "w", encoding="utf-8") as f:
                json.dump(self._local_data, f, indent=2)
        except Exception as e:
            print(f"[FirestoreService] Error saving local store: {e}")

    # Users Collection
    async def get_user(self, user_id: str) -> Optional[Dict[str, Any]]:
        if self.db:
            doc = self.db.collection("users").document(user_id).get()
            return doc.to_dict() if doc.exists else None
        return self._local_data.get("users", {}).get(user_id)

    async def save_user(self, user_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
        if self.db:
            self.db.collection("users").document(user_id).set(data, merge=True)
        self._local_data.setdefault("users", {})[user_id] = data
        self._save_local_data()
        return data

    # Households Collection
    async def get_household(self, user_id: str) -> Optional[Dict[str, Any]]:
        if self.db:
            doc = self.db.collection("households").document(user_id).get()
            return doc.to_dict() if doc.exists else None
        return self._local_data.get("households", {}).get(user_id)

    async def save_household(self, user_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
        if self.db:
            self.db.collection("households").document(user_id).set(data, merge=True)
        self._local_data.setdefault("households", {})[user_id] = data
        self._save_local_data()
        return data

    # Daily Routines Collection
    async def save_routine(self, routine_id: str, routine_data: Dict[str, Any]) -> Dict[str, Any]:
        if self.db:
            self.db.collection("daily_routines").document(routine_id).set(routine_data)
        self._local_data.setdefault("daily_routines", {})[routine_id] = routine_data
        self._save_local_data()
        return routine_data

    async def get_routine(self, routine_id: str) -> Optional[Dict[str, Any]]:
        if self.db:
            doc = self.db.collection("daily_routines").document(routine_id).get()
            return doc.to_dict() if doc.exists else None
        return self._local_data.get("daily_routines", {}).get(routine_id)

    async def list_routines(self, limit: int = 20) -> List[Dict[str, Any]]:
        if self.db:
            docs = self.db.collection("daily_routines").order_by("generated_at", direction="DESCENDING").limit(limit).stream()
            return [d.to_dict() for d in docs]
        routines = list(self._local_data.get("daily_routines", {}).values())
        return routines[:limit]

    # Routine Task Status Collection
    async def update_task_status(self, routine_id: str, task_id: str, is_completed: bool) -> bool:
        status_key = f"{routine_id}_{task_id}"
        status_data = {
            "routine_id": routine_id,
            "task_id": task_id,
            "is_completed": is_completed,
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        if self.db:
            self.db.collection("routine_task_status").document(status_key).set(status_data)
        
        # Also update local routine object
        self._local_data.setdefault("routine_task_status", {})[status_key] = status_data
        if routine_id in self._local_data.get("daily_routines", {}):
            tasks = self._local_data["daily_routines"][routine_id].get("tasks", [])
            for t in tasks:
                if t.get("task_id") == task_id:
                    t["is_completed"] = is_completed
                    break
        self._save_local_data()
        return True

firestore_service = FirestoreService()
