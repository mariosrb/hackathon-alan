"""Which changes actually reduce forecast error? Ablation on type 1 diabetes data.

Protocol: every person is split in time (first 70 % train, last 30 % test); one pooled
gradient-boosting model per variant is trained on all train parts and scored on all test
parts. Same protocol for every variant, so the differences are comparable.

Variants
  base        last 60 min of glucose, 3 slopes, time of day (the current model)
  delta       same features, but the model predicts the CHANGE (y - now) instead of y
  history3h   + 3 h of glucose, rolling mean/std, value 24 h ago (same time and target time)
  person      + the person's own mean and spread of glucose (from their train part only)
  meals       + carbs and bolus insulin of the last 30 min to 4 h (HUPA-UCM, AZT1D only)
  all         everything above

Usage: python ml/experiments.py
"""
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor

from datasets import EXT

HORIZONS = {30: 6, 60: 12}


def build(df):
    parts = []
    for sid, d in df.groupby("subject", sort=False):
        d = d.set_index("timestamp").sort_index()
        s = d.glucose.resample("5min").mean().interpolate(limit=3, limit_area="inside")
        if s.notna().sum() < 288 * 5:
            continue
        X = pd.DataFrame({f"g_{k}": s.shift(k) for k in range(36)})
        for k in (1, 3, 6, 12):
            X[f"d_{k}"] = s - s.shift(k)
        X["acc"] = X.d_3 - (s.shift(3) - s.shift(6))
        X["mean_3h"], X["std_3h"] = s.rolling(36).mean(), s.rolling(36).std()
        X["min_3h"], X["max_3h"] = s.rolling(36).min(), s.rolling(36).max()
        m = s.index.hour * 60 + s.index.minute
        X["tod_sin"], X["tod_cos"] = np.sin(2 * np.pi * m / 1440), np.cos(2 * np.pi * m / 1440)
        X["g_24h"] = s.shift(288)
        for h, k in HORIZONS.items():
            X[f"g_24h_target{h}"] = s.shift(288 - k)  # yesterday, at the time we are forecasting
            X[f"y{h}"] = s.shift(-k)
        logs = d.dataset.iat[0] in ("hupa_ucm", "azt1d", "cgmacros")  # cgmacros: carbs only, no insulin
        carbs = d.carbs.resample("5min").sum().reindex(s.index).fillna(0) if logs else pd.Series(np.nan, s.index)
        ins = d.insulin.resample("5min").sum().reindex(s.index).fillna(0) if logs else pd.Series(np.nan, s.index)
        for w in (6, 12, 24, 48):  # 30 min, 1 h, 2 h, 4 h
            X[f"carbs_{w * 5}"] = carbs.rolling(w, min_periods=1).sum()
            X[f"ins_{w * 5}"] = ins.rolling(w, min_periods=1).sum()
        valid = s.dropna().index
        cut = valid[0] + (valid[-1] - valid[0]) * 0.7
        X["split"] = np.where(X.index < cut, "train", "test")
        train_g = s[s.index < cut]
        X["p_mean"], X["p_std"] = train_g.mean(), train_g.std()
        X["subject"], X["dataset"], X["group"] = sid, d.dataset.iat[0], d.group.iat[0]
        parts.append(X.rename_axis("timestamp").reset_index())
    out = pd.concat(parts, ignore_index=True)
    return out[out[["g_0", "g_11", "d_6"]].notna().all(axis=1)]


BASE = [f"g_{k}" for k in range(12)] + ["d_1", "d_3", "d_6", "tod_sin", "tod_cos"]
HIST = [f"g_{k}" for k in range(12, 36)] + ["d_12", "acc", "mean_3h", "std_3h", "min_3h", "max_3h", "g_24h"]
PERSON = ["p_mean", "p_std"]
MEALS = [f"{v}_{w}" for v in ("carbs", "ins") for w in (30, 60, 120, 240)]


def score(data, cols, h, delta):
    y = f"y{h}"
    extra = [f"g_24h_target{h}"] if "g_24h" in cols else []
    tr = data[(data.split == "train") & data[y].notna()]
    tr = tr.sample(min(len(tr), 300_000), random_state=0)
    te = data[(data.split == "test") & data[y].notna()]
    target = tr[y] - tr.g_0 if delta else tr[y]
    gb = HistGradientBoostingRegressor(max_iter=400, learning_rate=0.05, max_leaf_nodes=63)
    gb.fit(tr[cols + extra], target)
    pred = gb.predict(te[cols + extra]) + (te.g_0.values if delta else 0)
    err = pred - te[y].values
    per = pd.DataFrame({"s": te.subject.values, "e2": err ** 2}).groupby("s").e2.mean() ** 0.5
    return per.median(), (np.abs(err) / te[y].values).mean() * 100


def run(data, label, variants):
    rows = []
    for name, cols, delta in variants:
        r = {"variant": name}
        for h in HORIZONS:
            rmse, mard = score(data, cols, h, delta)
            r[f"RMSE {h}"], r[f"MARD% {h}"] = rmse, mard
        rows.append(r)
    te = data[data.split == "test"]
    pers = {f"RMSE {h}": (te.assign(e2=(te.g_0 - te[f"y{h}"]) ** 2).dropna(subset=[f"y{h}"])
                          .groupby("subject").e2.mean() ** 0.5).median() for h in HORIZONS}
    print(f"\n{label}: {data.subject.nunique()} people  (persistence: 30 min {pers['RMSE 30']:.1f}, 60 min {pers['RMSE 60']:.1f})")
    print(pd.DataFrame(rows).set_index("variant").round(1).to_string())


if __name__ == "__main__":
    df = pd.read_parquet(EXT / "cgm_harmonized.parquet")
    data = build(df[df.group.isin(["T1D", "friend"])])
    common = [
        ("base", BASE, False),
        ("delta", BASE, True),
        ("delta + history3h", BASE + HIST, True),
        ("delta + history3h + person", BASE + HIST + PERSON, True),
    ]
    run(data[data.group == "T1D"], "All type 1 (HUPA-UCM, AZT1D, Shanghai)", common)
    logged = data[data.dataset.isin(["hupa_ucm", "azt1d"])]
    with_meals = common + [("delta + meals", BASE + MEALS, True), ("all", BASE + HIST + PERSON + MEALS, True)]
    run(logged, "Type 1 with meal and insulin logs (HUPA-UCM, AZT1D)", with_meals)
    macros = build(df[df.dataset == "cgmacros"])
    run(macros, "No insulin, meals logged with photos (CGMacros: T2D, prediabetes, healthy)", with_meals)
