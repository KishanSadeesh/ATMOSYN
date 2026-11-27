from typing import Dict, List, Optional
from app.schemas.routine import RoutineResponse
from app.services.firestore_service import firestore_service

class RoutineStore:
    """
    Persistence store using Cloud Firestore and local fallback for routines.
    """
    def __init__(self):
        self._cache: Dict[str, RoutineResponse] = {}

    async def save_routine(self, routine: RoutineResponse) -> RoutineResponse:
        self._cache[routine.routine_id] = routine
        await firestore_service.save_routine(routine.routine_id, routine.model_dump())
        return routine

    async def get_routine(self, routine_id: str) -> Optional[RoutineResponse]:
        if routine_id in self._cache:
            return self._cache[routine_id]
        data = await firestore_service.get_routine(routine_id)
        if data:
            routine = RoutineResponse.model_validate(data)
            self._cache[routine_id] = routine
            return routine
        return None

    async def list_routines(self) -> List[RoutineResponse]:
        data_list = await firestore_service.list_routines()
        res: List[RoutineResponse] = []
        for d in data_list:
            try:
                res.append(RoutineResponse.model_validate(d))
            except Exception:
                pass
        return res if res else list(self._cache.values())

    async def update_task_status(self, routine_id: str, task_id: str, is_completed: bool) -> Optional[RoutineResponse]:
        routine = await self.get_routine(routine_id)
        if not routine:
            return None
        
        for task in routine.tasks:
            if task.task_id == task_id:
                task.is_completed = is_completed
                await firestore_service.update_task_status(routine_id, task_id, is_completed)
                self._cache[routine_id] = routine
                return routine
        return None

routine_store = RoutineStore()
