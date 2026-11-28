"""Connecting the sensor: the real FreeStyle Libre through LibreLinkUp, or a demo."""
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from ..http import clean, get_service
from ..service import GlycoService

router = APIRouter(tags=["capteur"])


class ConnectIn(BaseModel):
    sensor: Literal["libre", "dexcom"] = "libre"
    mode: Literal["auto", "live", "demo"] = Field(
        default="auto", description="auto: the real Libre if LLU_EMAIL/LLU_PASSWORD are set, else a demo")
    scenario: Literal["hypo", "high", "evening", "middle"] = "hypo"
    speed: float = Field(default=60, gt=0, le=3600, description="Demo only: 60 = one minute of data per second")


@router.post("/session/connect", summary="« Connecter mon capteur » : le Libre réel, sinon une démo")
def connect(body: ConnectIn | None = None, service: GlycoService = Depends(get_service)):
    body = body or ConnectIn()
    try:
        return clean(service.connect(body.sensor, body.mode, body.scenario, body.speed))
    except FileNotFoundError as e:
        raise HTTPException(404, str(e)) from e
    except Exception as e:  # LibreLinkUp refused or is unreachable: the message is shown to the person
        raise HTTPException(502, f"Connexion au capteur impossible : {e}") from e


@router.post("/sync", summary="Fetch LibreLinkUp now")
def sync(service: GlycoService = Depends(get_service)):
    if service.llu is None:
        raise HTTPException(400, "LibreLinkUp n'est pas configuré (LLU_EMAIL / LLU_PASSWORD dans .env).")
    try:
        return clean(service.sync_librelinkup())
    except Exception as e:
        raise HTTPException(502, f"LibreLinkUp : {type(e).__name__}: {e}") from e
