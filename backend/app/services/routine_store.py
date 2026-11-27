from typing import Dict, List, Optional
from datetime import datetime, timezone
from app.schemas.routine import RoutineResponse

class RoutineStore:
    """
    In-memory and Firestore persistence store for generated routines
    and task completion status.
    """
    def __init__(self):
        self._routines: Dict[str, RoutineResponse] = {}

    def save_routine(self, routine: RoutineResponse) -> RoutineResponse:
        self._routines[routine.routine_id] = routine
        return routine

    def get_routine(self, routine_id: str) -> Optional[RoutineResponse]:
        return self._routines.get(routine_id)

    def list_routines(self) -> List[RoutineResponse]:
        return list(self._routines.values())

    def update_task_status(self, routine_id: str, task_id: str, is_completed: bool) -> Optional[RoutineResponse]:
        routine = self.get_routine(routine_id)
        if not routine:
            return None
        
        for task in routine.tasks:
            if task.task_id == task_id:
                task.is_completed = is_completed
                return routine
        return None

routine_store = RoutineStore()
