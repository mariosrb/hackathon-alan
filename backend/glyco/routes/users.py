"""People, their glucose, the forecast, Mo's notifications and the doctor report."""
from typing import Literal

import pandas as pd
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from ..http import clean, get_service
from ..service import GlycoService

router = APIRouter(tags=["glycémie"])


class UserIn(BaseModel):
    id: str = Field(pattern=r"^[A-Za-z0-9_-]{1,40}$")
    name: str = "Utilisateur"
    diabetes_type: Literal["T1D", "T2D", "prediabetes", "none", "unknown"] = "unknown"


class ReadingIn(BaseModel):
    timestamp: str = Field(description="Local time, ISO 8601, e.g. 2026-11-28T13:05:00")
    glucose_mgdl: float = Field(ge=20, le=600)


class ReadingsIn(BaseModel):
    readings: list[ReadingIn]
    source: str = "manual"


@router.get("/users")
def list_users(service: GlycoService = Depends(get_service)):
    return clean(service.storage.list_users())


@router.post("/users")
def create_user(u: UserIn, service: GlycoService = Depends(get_service)):
    return clean(service.storage.upsert_user(u.id, u.name, u.diabetes_type, "manual"))


@router.get("/users/{user_id}/status", summary="Everything the home screen needs in one call")
def status(user_id: str, service: GlycoService = Depends(get_service)):
    return clean(service.status(user_id))


@router.get("/users/{user_id}/forecast")
def forecast(user_id: str, service: GlycoService = Depends(get_service)):
    return clean(service.forecast(user_id))


@router.get("/users/{user_id}/glucose", summary="Readings of the last `hours` (for the past curve)")
def glucose(user_id: str, hours: float = Query(12, gt=0, le=24 * 90), service: GlycoService = Depends(get_service)):
    service.user(user_id)
    now = service.now_for(user_id)
    s = service.storage.get_readings(user_id, now - pd.Timedelta(hours=hours), now)
    return clean({"now": now.isoformat(), "readings": [{"time": t.isoformat(), "glucose_mgdl": round(g)}
                                                       for t, g in s.items()]})


@router.post("/users/{user_id}/readings", summary="Push readings from any source (manual, Thryve, tests)")
def push_readings(user_id: str, body: ReadingsIn, service: GlycoService = Depends(get_service)):
    points = [(pd.Timestamp(r.timestamp), r.glucose_mgdl) for r in body.readings]
    return {"readings_added": service.add_readings(user_id, points, body.source)}


@router.get("/users/{user_id}/events", summary="Notifications Mo has sent")
def events(user_id: str, hours: float = Query(24, gt=0, le=24 * 90), service: GlycoService = Depends(get_service)):
    service.user(user_id)
    now = service.now_for(user_id)
    return clean(service.storage.get_events(user_id, now - pd.Timedelta(hours=hours)))


@router.get("/users/{user_id}/report", summary="Doctor report (AGP statistics, episodes, personal pattern)")
def report(user_id: str, days: int = Query(14, ge=1, le=90), service: GlycoService = Depends(get_service)):
    return clean(service.report(user_id, days))
