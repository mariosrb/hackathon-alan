"""Doctor report (AGP-style statistics) and personal pattern detection."""
from __future__ import annotations

import numpy as np
import pandas as pd

from . import features as F

BANDS = [("very_low", 0, 54), ("low", 54, 70), ("in_range", 70, 181), ("high", 181, 251), ("very_high", 251, 1000)]


def _grid(readings: pd.Series) -> pd.Series:
    return F.regularize(readings).dropna()


def episodes(s: pd.Series, threshold: float, below: bool = True, min_minutes: int = 15) -> list[dict]:
    """Runs of readings beyond the threshold lasting at least min_minutes (5-min grid, gaps break runs)."""
    flag = (s < threshold) if below else (s > threshold)
    out, start, prev = [], None, None
    for t, f in flag.items():
        if f and start is not None and (t - prev) > pd.Timedelta("10min"):
            start = None
        if f and start is None:
            start = t
        if not f and start is not None:
            out.append((start, prev))
            start = None
        prev = t
    if start is not None:
        out.append((start, prev))
    res = []
    for a, b in out:
        dur = (b - a).total_seconds() / 60 + F.STEP_MIN
        if dur >= min_minutes:
            seg = s[a:b]
            res.append({"start": a.isoformat(), "end": b.isoformat(), "minutes": int(dur),
                        "extreme_mgdl": round(float(seg.min() if below else seg.max()))})
    return res


def risk_window(readings: pd.Series, min_days: int = 7) -> dict | None:
    """The person's own risky time of day, and how early it can be seen coming.

    Finds the 2-hour window of the day with the most time above 250 mg/dL, then checks,
    day by day, whether glucose 2 hours before the window predicts a peak above 250.
    """
    s = _grid(readings)
    days = s.index.normalize().nunique()
    if days < min_days:
        return None
    share = (s > 250).groupby(s.index.hour).mean().reindex(range(24), fill_value=0)
    two_h = share + share.shift(-1, fill_value=share.iloc[0])
    start = int(two_h.idxmax())
    if two_h[start] / 2 < 0.15:
        return None
    hours = [start, (start + 1) % 24]
    pre_hour = (start - 2) % 24
    in_win = s[s.index.hour.isin(hours)]
    peak = in_win.groupby(in_win.index.normalize()).max()
    pre = s[s.index.hour == pre_hour]
    pre = pre.groupby(pre.index.normalize()).mean()
    j = pd.concat([pre.rename("pre"), peak.rename("peak")], axis=1).dropna()
    if len(j) < min_days:
        return None
    hi, lo = j[j.pre > 180], j[j.pre < 140]
    return {
        "window": f"{start:02d}:00-{(start + 2) % 24:02d}:00",
        "window_start_hour": start,
        "share_of_time_above_250_pct": round(float(two_h[start] / 2 * 100), 1),
        "check_hour": pre_hour,
        "days": int(len(j)),
        "p_peak_if_high_before_pct": round(float((hi.peak > 250).mean() * 100), 0) if len(hi) >= 3 else None,
        "p_peak_if_low_before_pct": round(float((lo.peak > 250).mean() * 100), 0) if len(lo) >= 3 else None,
        "days_high_before": int(len(hi)),
    }


def build_report(readings: pd.Series, days: int = 14, end: pd.Timestamp | None = None) -> dict:
    s_all = _grid(readings)
    if s_all.empty:
        return {"status": "no_data"}
    end = pd.Timestamp(end) if end is not None else s_all.index.max()
    s = s_all[(s_all.index > end - pd.Timedelta(days=days)) & (s_all.index <= end)]
    if s.empty:
        return {"status": "no_data"}
    mean = float(s.mean())
    tir = {name: round(float(((s >= lo) & (s < hi)).mean() * 100), 1) for name, lo, hi in BANDS}
    hourly = s.groupby(s.index.hour).quantile([0.05, 0.25, 0.5, 0.75, 0.95]).unstack()
    daily = s.groupby(s.index.normalize()).agg(["mean", "count", lambda x: ((x >= 70) & (x <= 180)).mean() * 100])
    daily.columns = ["mean", "n", "tir"]
    lows = episodes(s, 70, below=True)
    severe = episodes(s, 54, below=True)
    highs = episodes(s, 250, below=False, min_minutes=30)
    best = daily[daily.n > 200].sort_values("tir", ascending=False).head(1)
    return {
        "status": "ok",
        "period": {"start": s.index.min().isoformat(), "end": s.index.max().isoformat(), "days": days,
                   "days_with_data": int(s.index.normalize().nunique()),
                   "sensor_coverage_pct": round(len(s) / (days * 288) * 100, 1)},
        "summary": {
            "mean_mgdl": round(mean), "sd_mgdl": round(float(s.std())),
            "cv_pct": round(float(s.std() / mean * 100), 1),
            "gmi_pct": round(3.31 + 0.02392 * mean, 1),
            "time_in_ranges_pct": tir,
            "targets": {"in_range_pct": ">70", "low_pct": "<4", "very_low_pct": "<1", "cv_pct": "<=36"},
        },
        "hourly_profile": [{"hour": int(h), "p5": round(r[0.05]), "p25": round(r[0.25]), "median": round(r[0.5]),
                            "p75": round(r[0.75]), "p95": round(r[0.95])} for h, r in hourly.iterrows()],
        "daily": [{"date": d.date().isoformat(), "mean_mgdl": round(r["mean"]), "in_range_pct": round(r.tir, 1)}
                  for d, r in daily.iterrows()],
        "events": {"lows_below_70": len(lows), "severe_lows_below_54": len(severe), "highs_above_250_30min": len(highs),
                   "low_episodes": lows[-20:], "high_episodes": highs[-20:]},
        "best_day": {"date": best.index[0].date().isoformat(), "in_range_pct": round(float(best.tir.iloc[0]), 1)}
        if not best.empty else None,
        "personal_pattern": risk_window(s_all[s_all.index <= end]),
    }
