"""Meals: the list with their outcome, manual entry, and the photo flow from ../meal.

Photo flow: POST /meals/analyze -> corrections on the draft (/meals/{id}/...) ->
POST /users/{user_id}/meals/{meal_id}/confirm, which stores the meal for the forecast.
"""
import threading
from datetime import datetime

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.routing import APIRoute
from pydantic import BaseModel, Field

from ..http import clean, get_service
from ..i18n import lang, tr
from ..meal_bridge import MealNotFound, meal_api
from ..service import GlycoService

router = APIRouter(tags=["repas"])

# meal/'s routes (analyze, describe, edit, voice, get, events), minus its own confirm: that one knows
# nothing about the user and would not feed the forecast.
MEAL_CONFIRM_PATH = "/meals/{meal_id}/confirm"
photo_router = APIRouter()
photo_router.routes.extend(r for r in meal_api.router.routes
                           if not (isinstance(r, APIRoute) and r.path == MEAL_CONFIRM_PATH))

_confirm_lock = threading.Lock()  # "already confirmed?" and the confirmation happen in one step


class MealIn(BaseModel):
    carbs_g: float | None = Field(default=None, ge=0, le=500)
    insulin_u: float | None = Field(default=None, ge=0, le=100)
    description: str | None = None
    timestamp: str | None = Field(default=None, description="Local time; defaults to now")


class MealConfirmIn(BaseModel):
    eaten_at: datetime | None = Field(
        default=None, description="When the meal was eaten, ISO 8601 with or without offset "
                                  "(without: local time). Defaults to now, the simulated time during a demo replay.")
    insulin_u: float | None = Field(default=None, ge=0, le=100, description="Insulin taken for this meal, if any")


@router.get("/users/{user_id}/meals",
            summary="Meals of the last `hours`, with slot, glucose at the meal, predicted and real peak")
def list_meals(user_id: str, hours: float = Query(24, gt=0, le=24 * 90), service: GlycoService = Depends(get_service)):
    return clean(service.meal_outcomes(user_id, hours))


@router.post("/users/{user_id}/meals", summary="Log a meal by hand (carbs, insulin); returns the updated forecast")
def add_meal(user_id: str, m: MealIn, service: GlycoService = Depends(get_service)):
    if m.carbs_g is None and m.insulin_u is None:
        raise HTTPException(422, tr("Indique au moins carbs_g ou insulin_u.", "Give at least carbs_g or insulin_u."))
    return clean(service.add_meal(user_id, m.carbs_g, m.insulin_u, m.description,
                                  pd.Timestamp(m.timestamp) if m.timestamp else None))


@router.post("/users/{user_id}/meals/{meal_id}/confirm",
             summary="« Oui, c'est ça » : enregistre le repas analysé et renvoie la prévision mise à jour")
def confirm_meal(user_id: str, meal_id: str, body: MealConfirmIn | None = None,
                 service: GlycoService = Depends(get_service)):
    service.user(user_id)
    body = body or MealConfirmIn()
    store = meal_api.store  # read at call time: tests swap it
    with _confirm_lock:
        try:
            draft = store.get(meal_id)
        except MealNotFound:
            raise HTTPException(404, tr(f"Repas introuvable : {meal_id}", f"Meal not found: {meal_id}")) from None
        if draft.status == "confirmed":
            raise HTTPException(409, tr("Ce repas est déjà confirmé : il compte déjà dans la prévision.",
                                        "This meal is already confirmed: it already counts in the forecast."))
        # storage convention: local wall-clock time without zone; default = now, simulated in a replay
        eaten = service.to_local(body.eaten_at) if body.eaten_at else service.now_for(user_id)
        eaten = eaten.floor("s")
        meal = store.confirm(meal_id, service.to_aware(eaten))
        out = service.add_meal(user_id, carbs=meal.totals.carbs_g, insulin=body.insulin_u,
                               description=meal.dish_name, ts=eaten, source="photo" if meal.photo else "voice",
                               details=meal.model_dump(mode="json"))
    return clean({"meal": meal_api.localize(meal, lang()).model_dump(mode="json"), "forecast": out["forecast"],
                  "predicted_peak": {"glucose_mgdl": out["meal"].get("predicted_peak_mgdl"),
                                     "time": out["meal"].get("predicted_peak_time")}})
