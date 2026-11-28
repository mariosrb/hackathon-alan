"""Accuracy metrics used by training, evaluation and the presentation pack."""
from __future__ import annotations

import numpy as np
import pandas as pd


def rmse(pred, y) -> float:
    e = np.asarray(pred, float) - np.asarray(y, float)
    return float(np.sqrt(np.nanmean(e ** 2)))


def mae(pred, y) -> float:
    return float(np.nanmean(np.abs(np.asarray(pred, float) - np.asarray(y, float))))


def mard(pred, y) -> float:
    y = np.asarray(y, float)
    return float(np.nanmean(np.abs(np.asarray(pred, float) - y) / y) * 100)


def clarke_zones(ref, pred) -> pd.Series:
    """Clarke error grid zone (A-E) of each (reference, prediction) pair, mg/dL."""
    ref, pred = np.asarray(ref, float), np.asarray(pred, float)
    zone = np.full(ref.shape, "B", dtype=object)
    a = ((ref <= 70) & (pred <= 70)) | ((pred <= 1.2 * ref) & (pred >= 0.8 * ref))
    e = ((ref >= 180) & (pred <= 70)) | ((ref <= 70) & (pred >= 180))
    c = (((ref >= 70) & (ref <= 290)) & (pred >= ref + 110)) | (((ref >= 130) & (ref <= 180)) & (pred <= (7 / 5) * ref - 182))
    d = ((ref >= 240) & ((pred >= 70) & (pred <= 180))) | ((ref <= 175 / 3) & (pred <= 180) & (pred >= 70)) | \
        (((ref >= 175 / 3) & (ref <= 70)) & (pred >= (6 / 5) * ref))
    zone[d] = "D"
    zone[c] = "C"
    zone[e] = "E"
    zone[a] = "A"
    return pd.Series(zone)


def per_person_rmse(df: pd.DataFrame, pred_col: str, y_col: str = "y") -> float:
    """Median over people of each person's RMSE (so long recordings do not dominate)."""
    d = df.dropna(subset=[pred_col, y_col])
    per = d.groupby("subject").apply(lambda x: rmse(x[pred_col], x[y_col]), include_groups=False)
    return float(per.median())


def forecast_scores(df: pd.DataFrame, pred_col: str, y_col: str = "y") -> dict:
    d = df.dropna(subset=[pred_col, y_col])
    zones = clarke_zones(d[y_col], d[pred_col])
    return {
        "rmse_median_person": per_person_rmse(d, pred_col, y_col),
        "rmse_pooled": rmse(d[pred_col], d[y_col]),
        "mae": mae(d[pred_col], d[y_col]),
        "mard_pct": mard(d[pred_col], d[y_col]),
        "clarke_A_pct": float((zones == "A").mean() * 100),
        "clarke_AB_pct": float(zones.isin(["A", "B"]).mean() * 100),
        "n": int(len(d)),
        "people": int(d.subject.nunique()),
    }


def alert_scores(t: pd.DataFrame, prob_col: str, thr: float, low: bool = True, lead_window_min: int = 60) -> dict:
    """Episode-level evaluation of an alarm that fires when prob > thr.

    t: rows of one or more people, columns subject, timestamp, g_now, prob_col (5-min grid).
    An episode starts at the first reading past the threshold (<70 or >250) after 30 min without any.
    Warned = the alarm was on at some point between 60 and 5 min before the episode started.
    Right = after the alarm switched on, the episode happened within 60 min.
    """
    lead_list, fired_ok, fired_n, n_ev, days = [], 0, 0, 0, 0.0
    for _, s in t.groupby("subject"):
        s = s.set_index("timestamp").sort_index()
        days += len(s) / 288
        cross = (s.g_now < 70) if low else (s.g_now > 250)
        recent = cross.astype(int).rolling("30min", closed="left").max().fillna(0)
        onsets = s.index[cross & (recent == 0)]
        alarm = (s[prob_col] > thr) & ~cross
        starts = s.index[alarm & ~alarm.shift(1, fill_value=False)]
        fired_n += len(starts)
        fired_ok += sum(cross[(cross.index > a) & (cross.index <= a + pd.Timedelta(f"{lead_window_min}min"))].any() for a in starts)
        for o in onsets:
            n_ev += 1
            w = alarm[(alarm.index >= o - pd.Timedelta(f"{lead_window_min}min")) & (alarm.index <= o - pd.Timedelta("5min"))]
            if w.any():
                lead_list.append((o - w[w].index[0]).total_seconds() / 60)
    return {
        "threshold": thr,
        "episodes": n_ev,
        "warned_pct": 100 * len(lead_list) / max(n_ev, 1),
        "median_lead_min": float(np.median(lead_list)) if lead_list else float("nan"),
        "alarms_right_pct": 100 * fired_ok / max(fired_n, 1),
        "alarms_per_day": fired_n / max(days, 1e-9),
    }
