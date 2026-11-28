"""Feature engineering shared by training and serving.

Both paths call `regularize` then `make_features`, so the model sees exactly the same inputs
in production as in training (no train/serve skew).

Conventions
- Glucose in mg/dL, on a regular 5-minute grid indexed by LOCAL wall-clock time (naive).
- Row t describes "now = t"; lags look back, targets look ahead.
- Missing information is NaN, never 0: the gradient-boosting models handle NaN natively.
  A user who never logs meals gets NaN meal features; a user who logs gets 0 when no meal.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

STEP_MIN = 5
HORIZONS = (15, 30, 45, 60, 90, 120)  # minutes ahead
LAG_STEPS = 36  # 3 h of history
MIN_HISTORY_STEPS = 12  # the last hour must be complete (after filling gaps <= 15 min)
MAX_FILL_STEPS = 3  # fill gaps up to 15 min by linear interpolation
MEAL_WINDOWS = (30, 60, 120, 240)  # minutes
DTYPE_CODES = {"T1D": 2.0, "T2D": 1.0, "prediabetes": 0.0, "healthy": 0.0, "none": 0.0}

GLUCOSE_FEATURES = (
    [f"g_{k}" for k in range(LAG_STEPS)]
    + ["d_1", "d_3", "d_6", "d_12", "acc", "mean_3h", "std_3h", "min_3h", "max_3h", "tod_sin", "tod_cos", "g_24h"]
)
PERSON_FEATURES = ["p_mean", "p_std", "dtype"]
MEAL_FEATURES = [f"{v}_{w}" for v in ("carbs", "ins") for w in MEAL_WINDOWS]
COMMON_FEATURES = GLUCOSE_FEATURES + PERSON_FEATURES + MEAL_FEATURES


def horizon_features(h: int) -> list[str]:
    """Features used by the model for horizon h (adds yesterday's value at the target time)."""
    return COMMON_FEATURES + [f"g_24h_target{h}"]


def regularize(glucose: pd.Series) -> pd.Series:
    """Readings at any timestamps -> mean per 5-min bin, short gaps filled, long gaps left NaN."""
    s = pd.to_numeric(glucose, errors="coerce").dropna().sort_index()
    s = s[~s.index.duplicated(keep="last")]
    s = s[(s >= 39) & (s <= 450)]
    if s.empty:
        return s
    s = s.resample(f"{STEP_MIN}min").mean()
    return s.interpolate(limit=MAX_FILL_STEPS, limit_area="inside")


def _event_sums(events: pd.Series | None, index: pd.DatetimeIndex) -> pd.Series | None:
    if events is None:
        return None
    if events.empty:
        return pd.Series(0.0, index=index)
    binned = events.sort_index().resample(f"{STEP_MIN}min").sum()
    return binned.reindex(index).fillna(0.0)


def make_features(
    s: pd.Series,
    carbs: pd.Series | None = None,
    insulin: pd.Series | None = None,
    p_mean: float = np.nan,
    p_std: float = np.nan,
    dtype: float = np.nan,
) -> pd.DataFrame:
    """One feature row per 5-min timestamp of the regularized series `s`.

    carbs / insulin: event series (grams / units) indexed by local time, or None if unknown.
    """
    steps_day = 24 * 60 // STEP_MIN
    cols: dict[str, pd.Series | np.ndarray | float] = {}
    for k in range(LAG_STEPS):
        cols[f"g_{k}"] = s.shift(k)
    for k in (1, 3, 6, 12):
        cols[f"d_{k}"] = s - s.shift(k)
    cols["acc"] = (s - s.shift(3)) - (s.shift(3) - s.shift(6))
    roll = s.rolling(LAG_STEPS, min_periods=LAG_STEPS // 2)
    cols["mean_3h"], cols["std_3h"] = roll.mean(), roll.std()
    cols["min_3h"], cols["max_3h"] = roll.min(), roll.max()
    minutes = s.index.hour * 60 + s.index.minute
    cols["tod_sin"] = np.sin(2 * np.pi * minutes / 1440)
    cols["tod_cos"] = np.cos(2 * np.pi * minutes / 1440)
    cols["g_24h"] = s.shift(steps_day)
    for h in HORIZONS:
        cols[f"g_24h_target{h}"] = s.shift(steps_day - h // STEP_MIN)
    cols["p_mean"], cols["p_std"], cols["dtype"] = p_mean, p_std, dtype
    for name, events in (("carbs", carbs), ("ins", insulin)):
        sums = _event_sums(events, s.index)
        for w in MEAL_WINDOWS:
            cols[f"{name}_{w}"] = np.nan if sums is None else sums.rolling(w // STEP_MIN, min_periods=1).sum()
    X = pd.DataFrame(cols, index=s.index)
    X["g_now"] = s
    return X.astype("float32")


def has_enough_history(X: pd.DataFrame) -> pd.Series:
    """Rows usable for a forecast: the last hour of glucose is known."""
    return X[[f"g_{k}" for k in range(MIN_HISTORY_STEPS)]].notna().all(axis=1)


def add_targets(X: pd.DataFrame, s: pd.Series) -> pd.DataFrame:
    """Training targets: future glucose per horizon, and hypo / high within the next 60 min."""
    out = X.copy()
    for h in HORIZONS:
        out[f"y{h}"] = s.shift(-(h // STEP_MIN)).astype("float32")
    win = 60 // STEP_MIN
    for name, cond in (("hypo60", s < 70), ("high60", s > 250)):
        flag = cond.astype(float).where(s.notna())
        out[name] = flag[::-1].rolling(win, min_periods=win).max()[::-1].shift(-1).astype("float32")
    return out


def person_stats(s: pd.Series, min_days: float = 3.0) -> tuple[float, float]:
    """The person's usual level and spread, only once there are a few days of data."""
    s = s.dropna()
    if len(s) < min_days * 24 * 60 / STEP_MIN:
        return np.nan, np.nan
    return float(s.mean()), float(s.std())
