import numpy as np
import pandas as pd

from glyco import signals as S
from glyco.report import build_report, episodes, risk_window
from tests.conftest import make_series


def test_forecast_shape_and_order(forecaster):
    s = make_series(hours=30)
    fc = forecaster.forecast(s, None, "T1D")
    assert fc["status"] == "ok"
    assert [p["minutes"] for p in fc["curve"]] == [0, 15, 30, 45, 60, 90, 120]
    for p in fc["curve"]:
        assert 40 <= p["low"] <= p["median"] <= p["high"] <= 400
    assert 0 <= fc["risk"]["hypo_within_60min"] <= 1
    assert fc["inputs"]["yesterday_known"] is True


def test_band_widens_with_horizon(forecaster):
    fc = forecaster.forecast(make_series(hours=30), None, "T1D")
    widths = [p["high"] - p["low"] for p in fc["curve"]]
    assert widths[-1] > widths[1]


def test_falling_glucose_raises_hypo_risk(forecaster):
    idx = pd.date_range("2026-11-28 08:00", periods=48, freq="5min")
    flat = pd.Series(130.0, index=idx)
    falling = pd.Series(np.r_[np.full(36, 150.0), 150 - 12.5 * np.arange(1, 13)], index=idx)  # -2.5 mg/dL/min
    p_flat = forecaster.forecast(flat, None, "T1D")["risk"]["hypo_within_60min"]
    p_fall = forecaster.forecast(falling, None, "T1D")["risk"]["hypo_within_60min"]
    assert p_fall > 0.5 > p_flat


def test_stale_and_insufficient(forecaster):
    s = make_series(hours=5)
    assert forecaster.forecast(s, now=s.index[-1] + pd.Timedelta("1h"))["status"] == "stale"
    assert forecaster.forecast(s.iloc[-6:])["status"] == "insufficient_data"
    assert forecaster.forecast(pd.Series(dtype=float))["status"] == "no_data"


def test_meals_change_the_forecast(forecaster):
    s = make_series(hours=30, amp=5)
    now = s.index[-1]
    no_meal = forecaster.forecast(s, pd.DataFrame({"ts": [], "carbs": [], "insulin": []}), "T2D")
    meal = forecaster.forecast(s, pd.DataFrame({"ts": [now], "carbs": [90.0], "insulin": [None]}), "T2D")
    assert meal["curve"][4]["median"] > no_meal["curve"][4]["median"]


def _fc(g, p_hypo=0.0, p_high=0.0, rate=0.0, med60=None):
    curve = [{"minutes": m, "median": med60 or g, "low": g - 10, "high": g + 10} for m in (0, 15, 30, 45, 60, 90, 120)]
    return {"status": "ok", "current": {"glucose_mgdl": g}, "trend": {"rate_mgdl_per_min": rate, "label": "stable"},
            "risk": {"hypo_within_60min": p_hypo, "above_250_within_60min": p_high}, "curve": curve}


def test_signals_rules():
    now = pd.Timestamp("2026-11-28 12:00")
    hist = pd.Series(dtype=float)
    kinds = lambda fc: [e.kind for e in S.detect(fc, hist, now)]
    assert kinds(_fc(50)) == ["very_low"]
    assert kinds(_fc(65)) == ["low"]
    assert kinds(_fc(110, p_hypo=0.7, rate=-2.5)) == ["hypo_risk"]
    assert kinds(_fc(150, rate=-3.2)) == ["rapid_fall"]
    assert kinds(_fc(200, p_high=0.8)) == ["high_coming"]
    assert kinds(_fc(120)) == []
    msg = S.detect(_fc(110, p_hypo=0.7, rate=-2.5), hist, now)[0].message
    assert "70 %" in msg and "insuline" not in msg


def test_headline_reassures_when_all_is_well():
    h = S.headline(_fc(120), [])
    assert h["severity"] == "ok" and h["message"].startswith("Tout va bien")


def test_report_and_patterns():
    # 14 days where 19-21 h is high whenever 17 h is high
    idx = pd.date_range("2026-11-01", periods=14 * 288, freq="5min")
    g = pd.Series(120.0, index=idx)
    for i, day in enumerate(pd.date_range("2026-11-01", periods=14)):
        if i % 3:
            g[day + pd.Timedelta("17h"): day + pd.Timedelta("18h")] = 200
            g[day + pd.Timedelta("19h"): day + pd.Timedelta("20h55min")] = 290
    g[pd.Timestamp("2026-11-05 03:00"): pd.Timestamp("2026-11-05 03:40")] = 60
    rep = build_report(g, 14)
    assert rep["status"] == "ok"
    assert rep["events"]["lows_below_70"] == 1
    assert len(rep["hourly_profile"]) == 24
    pat = risk_window(g)
    assert pat["window_start_hour"] == 19 and pat["check_hour"] == 17
    assert pat["p_peak_if_high_before_pct"] == 100
    assert len(episodes(g, 250, below=False)) >= 9


def test_demo_scenarios_are_real():
    from glyco.config import Settings
    from glyco.sources import load_recording, pick_start

    s, _, _ = load_recording("hupa_t1d", Settings())
    for scenario, check in (("hypo", lambda w: (w < 70).any()), ("high", lambda w: (w > 250).any())):
        t0, found = pick_start(s, scenario)
        assert found, scenario
        window = s[t0: t0 + pd.Timedelta("75min")]
        assert check(window), scenario
        assert t0 - s.index.min() >= pd.Timedelta("24h")


def test_replay_keeps_time_of_day():
    from glyco.sources import Replay

    s = make_series(start="2018-09-20 00:00", hours=72)
    rp = Replay(s, None, pd.Timestamp("2018-09-22 16:40"), speed=60, warmup_hours=24,
                wall_now=pd.Timestamp("2026-11-28 09:13:27"))
    assert rp.virtual_now().strftime("%H:%M") == "16:40"
    points, _ = rp.due()
    assert points[-1][0] == pd.Timestamp("2026-11-28 16:40")
    assert all(t.strftime("%M") in {f"{m:02d}" for m in range(0, 60, 5)} for t, _ in points)


def test_meal_after_last_reading_counts(forecaster):
    """Readings lag a few minutes: a meal logged now, after the last reading, must still count."""
    s = make_series(hours=30, amp=5)
    later = s.index[-1] + pd.Timedelta("7min")
    no_meal = forecaster.forecast(s, pd.DataFrame({"ts": [], "carbs": [], "insulin": []}), "T2D", now=later)
    meal = forecaster.forecast(s, pd.DataFrame({"ts": [later], "carbs": [90.0], "insulin": [None]}), "T2D", now=later)
    assert meal["curve"][4]["median"] > no_meal["curve"][4]["median"]
