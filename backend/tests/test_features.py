import numpy as np
import pandas as pd

from glyco import features as F
from tests.conftest import make_series


def test_regularize_fills_short_gaps_only():
    s = make_series(hours=3)
    s = s.drop(s.index[10:12])  # 10 min gap -> filled
    s = s.drop(s.index[20:30])  # 50 min gap -> stays missing
    r = F.regularize(s)
    assert r.index.freq is not None or (r.index.to_series().diff().dropna() == pd.Timedelta("5min")).all()
    assert r.iloc[10:12].notna().all()
    assert r.isna().sum() >= 6


def test_regularize_averages_minute_readings():
    idx = pd.date_range("2026-11-28 10:00", periods=10, freq="1min")
    s = pd.Series(np.arange(100, 110, dtype=float), index=idx)
    r = F.regularize(s)
    assert list(r.index) == [pd.Timestamp("2026-11-28 10:00"), pd.Timestamp("2026-11-28 10:05")]
    assert r.iloc[0] == 102.0


def test_no_look_ahead_serving_equals_training():
    """The features of time t must be identical whether computed on the full recording (training)
    or on the data available at t (serving)."""
    s = F.regularize(make_series(hours=40))
    carbs = pd.Series([40.0, 25.0], index=[s.index[100], s.index[300]])
    full = F.make_features(s, carbs, None, 140.0, 40.0, 2.0)
    for t in (s.index[350], s.index[400], s.index[-1]):
        live = F.make_features(s[:t], carbs[carbs.index <= t], None, 140.0, 40.0, 2.0)
        pd.testing.assert_series_equal(full.loc[t], live.iloc[-1], check_names=False)


def test_meal_features_unknown_vs_none():
    s = F.regularize(make_series(hours=5))
    unknown = F.make_features(s, None, None)
    nothing = F.make_features(s, pd.Series(dtype=float), pd.Series(dtype=float))
    assert unknown[F.MEAL_FEATURES].isna().all().all()
    assert (nothing[F.MEAL_FEATURES].iloc[-1] == 0).all()


def test_targets_look_ahead():
    s = F.regularize(make_series(hours=5))
    X = F.add_targets(F.make_features(s), s)
    t = s.index[10]
    assert X.loc[t, "y30"] == np.float32(s.loc[t + pd.Timedelta("30min")])
    assert X["hypo60"].iloc[-1] != X["hypo60"].iloc[-1]  # NaN: the future is unknown at the end
