"""HTTP routes for the meal photo feature. Mount with `app.include_router(meal.api.router)`."""
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from .models import ConfirmInput, GramsUpdate, Meal, MealEvent, VoiceInput
from .lang import pick, request_lang
from .service import MealNotFound, MealStore, localize
from .vision import MealAIError, NotAnImage

router = APIRouter(prefix="/meals", tags=["repas"])
store = MealStore()
MAX_UPLOAD = 15 * 1024 * 1024


def _call(lang: str, fn, *args):
    """Run a store method; the answer and the errors come back in the request's language."""
    try:
        out = fn(*args)
    except MealNotFound as e:
        raise HTTPException(404, e.text(lang)) from None
    except NotAnImage as e:
        raise HTTPException(415, e.text(lang)) from None
    except MealAIError as e:
        raise HTTPException(502, e.text(lang)) from None
    return localize(out, lang)


# Plain `def` routes: FastAPI runs them in a thread pool, so a 5-10 s Claude call
# does not block the other requests.

@router.post("/analyze", response_model=Meal, summary="Écran 10 → 11 : analyser la photo du repas")
def analyze(photo: UploadFile = File(..., description="Photo du repas (JPEG, PNG ou WebP)"),
            lang: str = Depends(request_lang)):
    raw = photo.file.read(MAX_UPLOAD + 1)
    if len(raw) > MAX_UPLOAD:
        raise HTTPException(413, pick(lang, "La photo dépasse 15 Mo.", "The photo is larger than 15 MB."))
    return _call(lang, store.analyze_photo, raw)


@router.post("/describe", response_model=Meal, summary="Écran 10, bouton « À la voix » : repas décrit sans photo")
def describe(body: VoiceInput, lang: str = Depends(request_lang)):
    return _call(lang, store.describe, body.transcript)


@router.get("/events", response_model=list[MealEvent], summary="Repas confirmés, pour la prévision de glycémie")
def events(since: Optional[datetime] = None):
    return store.events(since)


@router.get("/{meal_id}", response_model=Meal)
def get_meal(meal_id: str, lang: str = Depends(request_lang)):
    return _call(lang, store.get, meal_id)


@router.patch("/{meal_id}/items/{item_id}", response_model=Meal, summary="Modifier la quantité d'un aliment")
def set_grams(meal_id: str, item_id: str, body: GramsUpdate, lang: str = Depends(request_lang)):
    return _call(lang, store.set_grams, meal_id, item_id, body.grams)


@router.delete("/{meal_id}/items/{item_id}", response_model=Meal, summary="Retirer un aliment")
def remove_item(meal_id: str, item_id: str, lang: str = Depends(request_lang)):
    return _call(lang, store.remove_item, meal_id, item_id)


@router.post("/{meal_id}/voice", response_model=Meal, summary="« J'ai oublié un truc, je le dis »")
def voice(meal_id: str, body: VoiceInput, lang: str = Depends(request_lang)):
    return _call(lang, store.apply_voice, meal_id, body.transcript)


@router.post("/{meal_id}/confirm", response_model=Meal, summary="« Oui, c'est ça »")
def confirm(meal_id: str, body: Optional[ConfirmInput] = None, lang: str = Depends(request_lang)):
    return _call(lang, store.confirm, meal_id, body.eaten_at if body else None)
