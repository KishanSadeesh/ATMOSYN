from fastapi import APIRouter, HTTPException, Path
from typing import List
from app.schemas.routine import RoutineResponse, TaskStatusUpdate
from app.services.routine_store import routine_store

router = APIRouter()

@router.get("", response_model=List[RoutineResponse])
async def list_saved_routines():
    """
    List all previously generated daily routines from Firestore / Datastore.
    """
    return await routine_store.list_routines()

@router.get("/{routine_id}", response_model=RoutineResponse)
async def get_routine(routine_id: str = Path(..., description="The routine ID")):
    """
    Get a specific routine by ID.
    """
    routine = await routine_store.get_routine(routine_id)
    if not routine:
        raise HTTPException(status_code=404, detail="Routine not found")
    return routine

@router.put("/{routine_id}/tasks/{task_id}", response_model=RoutineResponse)
async def update_task_status(
    routine_id: str,
    task_id: str,
    update: TaskStatusUpdate
):
    """
    Toggle or update completion status for a specific routine task.
    """
    routine = await routine_store.update_task_status(
        routine_id=routine_id,
        task_id=task_id,
        is_completed=update.is_completed
    )
    if not routine:
        raise HTTPException(status_code=404, detail="Routine or task not found")
    return routine
