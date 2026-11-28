"""Load the trained models and turn a person's recent readings into a forecast."""
from __future__ import annotations

import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd

from . import features as F
from .i18n import tr

STALE_AFTER_MIN = 20  # no forecast if the last reading is older than this


def trend_of(rate: float | None) -> dict:
    """Same arrows as the Libre app: thresholds at 1 and 2 mg/dL per minute."""
    if rate is None or np.isnan(rate):
        return {"rate_mgdl_per_min": None, "arrow": "?", "label": tr("inconnue", "unknown")}
    if rate <= -2:
        arrow, label = "↓", tr("en baisse rapide", "falling fast")
    elif rate <= -1:
        arrow, label = "↘", tr("en baisse", "falling")
    elif rate < 1:
        arrow, label = "→", tr("stable", "steady")
    elif rate < 2:
        arrow, label = "↗", tr("en hausse", "rising")
    else:
        arrow, label = "↑", tr("en hausse rapide", "rising fast")
    return {"rate_mgdl_per_min": round(float(rate), 2), "arrow": arrow, "label": label}


class Forecaster:
    def __init__(self, model_dir: Path | str):
        model_dir = Path(model_dir)
        self.models: dict = joblib.load(model_dir / "glyco_models.joblib")
        self.meta: dict = json.loads((model_dir / "metadata.json").read_text())
        self.offsets = {int(k): v for k, v in self.meta["conformal_offsets_mgdl"].items()}

    @property
    def info(self) -> dict:
        return {"trained_at": self.meta["trained_at"], "horizons_min": self.meta["horizons_min"],
                "band": self.meta["band"], "models": len(self.models)}

    def features_at_last(self, readings: pd.Series, meals: pd.DataFrame | None, diabetes_type: str,
                         history: pd.Series | None = None) -> tuple[pd.Series, pd.Timestamp] | tuple[None, None]:
        s = F.regularize(readings)
        if s.empty:
            return None, None
        hist = F.regularize(history) if history is not None and not history.empty else s
        p_mean, p_std = F.person_stats(hist.iloc[-14 * 288:])
        carbs = insulin = None
        if meals is not None:  # the user logs meals: no entry means no meal
            m = meals.copy()
            # A meal logged after the last sensor reading (readings lag a few minutes) is "just eaten":
            # count it at the last reading, where the forecast starts, instead of dropping it.
            m["ts"] = pd.to_datetime(m["ts"]).clip(upper=s.index[-1])
            carbs = m.set_index("ts")["carbs"].dropna() if not m.empty else pd.Series(dtype=float)
            insulin = m.set_index("ts")["insulin"].dropna() if not m.empty else pd.Series(dtype=float)
        X = F.make_features(s, carbs, insulin, p_mean, p_std, F.DTYPE_CODES.get(diabetes_type, np.nan))
        return X.iloc[-1], X.index[-1]

    def forecast(self, readings: pd.Series, meals: pd.DataFrame | None = None, diabetes_type: str = "unknown",
                 now: pd.Timestamp | None = None, history: pd.Series | None = None) -> dict:
        """readings: local timestamp -> mg/dL, at least the last 3 h (more is better, up to 30 h).
        meals: DataFrame(ts, carbs, insulin) if the user logs meals, else None.
        now: the current time (defaults to the last reading)."""
        if readings.empty:
            return {"status": "no_data", "message": tr("Aucune mesure reçue pour l'instant.", "No readings received yet.")}
        last_t = readings.index.max()
        now = pd.Timestamp(now) if now is not None else last_t
        current = float(readings.loc[last_t]) if not isinstance(readings.loc[last_t], pd.Series) else float(readings.loc[last_t].iloc[-1])
        base = {"now": last_t.isoformat(), "current": {"time": last_t.isoformat(), "glucose_mgdl": round(current)}}
        age = (now - last_t).total_seconds() / 60
        if age > STALE_AFTER_MIN:
            return base | {"status": "stale", "message": tr(f"Dernière mesure il y a {age:.0f} min : pas de prévision fiable.",
                                                            f"Last reading {age:.0f} min ago: no reliable forecast."),
                           "minutes_since_last_reading": round(age)}
        row, t = self.features_at_last(readings, meals, diabetes_type, history)
        if row is None or not bool(F.has_enough_history(row.to_frame().T).iloc[0]):
            return base | {"status": "insufficient_data",
                           "message": tr("Il faut au moins une heure de mesures récentes pour prévoir.",
                                         "I need at least one hour of recent readings to forecast.")}
        g0 = float(row["g_now"])
        rate = float(row["d_3"]) / 15 if not np.isnan(row["d_3"]) else None
        curve = [{"minutes": 0, "time": t.isoformat(), "median": round(g0), "low": round(g0), "high": round(g0)}]
        for h in F.HORIZONS:
            x = row[F.horizon_features(h)].to_frame().T.astype("float32")
            med = g0 + float(self.models[f"point_{h}"].predict(x)[0])
            lo = g0 + float(self.models[f"q10_{h}"].predict(x)[0]) - self.offsets.get(h, 0.0)
            hi = g0 + float(self.models[f"q90_{h}"].predict(x)[0]) + self.offsets.get(h, 0.0)
            lo, hi = min(lo, med), max(hi, med)
            curve.append({"minutes": h, "time": (t + pd.Timedelta(minutes=h)).isoformat(),
                          "median": round(float(np.clip(med, 40, 400))),
                          "low": round(float(np.clip(lo, 40, 400))), "high": round(float(np.clip(hi, 40, 400)))})
        x60 = row[F.horizon_features(60)].to_frame().T.astype("float32")
        risk = {name: round(float(self.models[name].predict_proba(x60)[0, 1]), 3) for name in ("hypo60", "high60")}
        return base | {
            "status": "ok",
            "trend": trend_of(rate),
            "curve": curve,
            "risk": {"hypo_within_60min": risk["hypo60"], "above_250_within_60min": risk["high60"]},
            "inputs": {"meals_known": meals is not None, "personal_profile": not np.isnan(row["p_mean"]),
                       "yesterday_known": not np.isnan(row["g_24h"])},
        }
