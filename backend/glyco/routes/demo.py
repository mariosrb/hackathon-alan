"""Demo replays: recorded data played as if it were live."""
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from ..http import clean, get_service
from ..service import GlycoService

router = APIRouter(tags=["démo"])


class ReplayIn(BaseModel):
    user_id: str = "demo"
    source: str = Field(default="hupa_t1d", description="'friend' or a CSV name in demo_data/")
    scenario: Literal["hypo", "high", "evening", "middle"] = "hypo"
    speed: float = Field(default=60, gt=0, le=3600, description="60 = one minute of recording per second")
    start: str | None = Field(default=None, description="Recording time to start from (overrides scenario)")
    history_days: float = Field(default=3, ge=1, le=30,
                                description="Days of past data loaded at once (>= 7 unlocks the personal risky window)")


@router.post("/demo/replay", summary="Play recorded data as if live (demo / fallback)")
def start_replay(r: ReplayIn, service: GlycoService = Depends(get_service)):
    try:
        return clean(service.start_replay(r.user_id, r.source, r.scenario, r.speed, r.start, r.history_days))
    except FileNotFoundError as e:
        raise HTTPException(404, str(e)) from e


@router.delete("/demo/replay/{user_id}")
def stop_replay(user_id: str, service: GlycoService = Depends(get_service)):
    return {"stopped": service.stop_replay(user_id)}
