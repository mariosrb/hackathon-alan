"""Baseline glucose forecasting on one person's CGM trace (5-min grid).

Chronological split (first 70 % of days train, last 30 % test), horizons 30/60/120 min.
Models: persistence, linear extrapolation of the last 30 min, ridge on lag features,
gradient boosting on lag features. Also scores early warnings: does the model see a
hypo (<70) or a strong high (>250) coming, and how many minutes before it happens?

Usage: python ml/baseline_forecast.py data/private/cgm_from_pdf.csv
"""
import sys

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.linear_model import Ridge

STEP = 5
LAGS = 12  # 60 min of history
HORIZONS = [30, 60, 120]


def load(path):
    df = pd.read_csv(path, parse_dates=["timestamp"])
    s = df.set_index("timestamp").glucose_mgdl.resample("5min").mean()
    return s.interpolate(limit=3, limit_area="inside")  # fill gaps up to 15 min only


def features(s):
    X = pd.DataFrame({f"g_{k}": s.shift(k) for k in range(LAGS)})
    for k in (1, 3, 6):
        X[f"d_{k}"] = s - s.shift(k)
    minutes = s.index.hour * 60 + s.index.minute
    X["tod_sin"], X["tod_cos"] = np.sin(2 * np.pi * minutes / 1440), np.cos(2 * np.pi * minutes / 1440)
    return X


def main(path):
    s = load(path)
    X = features(s)
    cut = s.index[0] + (s.index[-1] - s.index[0]) * 0.7
    print(f"{s.notna().sum()} points, train < {cut:%Y-%m-%d}, test after\n")
    results, preds = [], {}
    for h in HORIZONS:
        k = h // STEP
        y = s.shift(-k)
        ok = X.notna().all(axis=1) & y.notna()
        tr, te = ok & (s.index < cut), ok & (s.index >= cut)
        slope = (s - s.shift(6)) / 6
        cand = {
            "persistence": s[te],
            "linear_30min": (s + slope * k).clip(40, 400)[te],
            "ridge": pd.Series(Ridge(1.0).fit(X[tr], y[tr]).predict(X[te]), index=y[te].index),
            "gboost": pd.Series(HistGradientBoostingRegressor(max_iter=300, learning_rate=0.05)
                                .fit(X[tr], y[tr]).predict(X[te]), index=y[te].index),
        }
        for name, p in cand.items():
            err = p - y[te]
            results.append({"horizon_min": h, "model": name, "RMSE": np.sqrt((err ** 2).mean()),
                            "MAE": err.abs().mean(), "MARD_%": (err.abs() / y[te]).mean() * 100})
            preds[(h, name)] = p
    print(pd.DataFrame(results).pivot(index="model", columns="horizon_min").round(1).to_string(), "\n")

    # early-warning scoring at 30 min: alert when the forecast crosses the threshold
    test = s[s.index >= cut]
    for label, thr, below in [("hypo <70", 70, True), ("high >250", 250, False)]:
        state = (test < thr) if below else (test > thr)
        onsets = test.index[state & ~state.shift(1, fill_value=True)]
        for model in ("linear_30min", "ridge", "gboost"):
            p = preds[(30, model)]
            alarm = (p < thr) if below else (p > thr)
            caught, leads = 0, []
            for t in onsets:
                win = alarm[(alarm.index >= t - pd.Timedelta("45min")) & (alarm.index <= t)]
                hit = win[win]
                if len(hit):
                    caught += 1
                    leads.append((t - hit.index[0]).total_seconds() / 60)
            fired = alarm[alarm & ~alarm.shift(1, fill_value=False)]
            true_alarms = sum(state[(state.index > t) & (state.index <= t + pd.Timedelta("45min"))].any() for t in fired.index)
            print(f"{label:9s} {model:12s} events={len(onsets):3d} caught={caught/len(onsets):5.0%} "
                  f"median_lead={np.median(leads) if leads else float('nan'):4.0f} min  "
                  f"alarm_precision={true_alarms/max(len(fired),1):5.0%}")


if __name__ == "__main__":
    main(sys.argv[1])
