"""Helpers shared by the route modules (glyco/routes/*)."""
from __future__ import annotations

import math

import numpy as np
import pandas as pd
from fastapi import Request

from .service import GlycoService


def clean(obj):
    """JSON-safe: numpy -> python, NaN -> null, timestamps -> ISO."""
    if isinstance(obj, dict):
        return {str(k): clean(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [clean(v) for v in obj]
    if isinstance(obj, np.generic):
        obj = obj.item()
    if isinstance(obj, float) and (math.isnan(obj) or math.isinf(obj)):
        return None
    if isinstance(obj, pd.Timestamp):
        return obj.isoformat()
    return obj


def get_service(request: Request) -> GlycoService:
    """FastAPI dependency: `service: GlycoService = Depends(get_service)`."""
    return request.app.state.service
