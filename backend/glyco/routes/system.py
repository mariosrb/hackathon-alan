"""State of the backend and model card."""
import shutil

from fastapi import APIRouter, Depends

from ..http import clean, get_service
from ..meal_bridge import meal_vision
from ..service import GlycoService

router = APIRouter(tags=["système"])


@router.get("/health", summary="Backend state: model, sensor, demo replays, meal photo")
def health(service: GlycoService = Depends(get_service)):
    return clean({
        "status": "ok", "model": service.forecaster.info, "users": len(service.storage.list_users()),
        "librelinkup_configured": service.llu is not None,
        "live_user_id": service.settings.llu_user_id if service.llu is not None else None,
        "replays": list(service.replays),
        "meal_photo": {"llm": meal_vision.BACKEND, "model": meal_vision.MODEL,
                       "claude_cli_found": shutil.which("claude") is not None},
    })


@router.get("/model", summary="Model card: training data and measured accuracy")
def model_card(service: GlycoService = Depends(get_service)):
    m = service.forecaster.meta
    return clean({k: m[k] for k in ("trained_at", "horizons_min", "band", "alert_thresholds", "training_data",
                                    "metrics_known_user", "metrics_new_user", "alerts", "conformal_offsets_mgdl")})
