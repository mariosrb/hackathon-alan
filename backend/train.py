"""Train, evaluate and export the glucose models, plus the numbers for the presentation.

    uv run --extra train python train.py
    (input: ../data/external/cgm_harmonized.parquet, built by ../ml/datasets.py)

Models (gradient boosting, scikit-learn), all predicting from the same features:
  point_{h}      glucose change over the next h minutes (h = 15, 30, 45, 60, 90, 120)
  q10_{h} q90_{h} 10th / 90th percentile of that change -> 80 % band, widened by a conformal offset
  hypo60         probability of a reading < 70 mg/dL within the next 60 minutes
  high60         probability of a reading > 250 mg/dL within the next 60 minutes

Evaluation (every person split in time: 60 % train, 10 % calibration, 30 % test)
  known user     models trained on everyone's past, tested on everyone's future
  new user       leave-one-dataset-out: trained without anyone from the tested dataset;
                 "day 1" also hides the person's usual level and yesterday's values
The final models are then refit on all the data and saved to models/.
"""
from __future__ import annotations

import argparse
import json
import time
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor
from sklearn.metrics import roc_auc_score

from glyco import features as F
from glyco.metrics import alert_scores, forecast_scores

ROOT = Path(__file__).resolve().parent
QUANTILES = {"q10": 0.1, "q90": 0.9}
TRAIN_ROWS = 400_000
GBM = dict(max_iter=300, learning_rate=0.06, max_leaf_nodes=63, min_samples_leaf=40, random_state=0)
LOGGED_CARBS = {"hupa_ucm", "azt1d", "cgmacros"}
LOGGED_INSULIN = {"hupa_ucm", "azt1d"}
DAY1_HIDDEN = ["p_mean", "p_std", "g_24h"] + [f"g_24h_target{h}" for h in F.HORIZONS]


def log(msg: str) -> None:
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)


def build_dataset(df: pd.DataFrame) -> pd.DataFrame:
    parts = []
    for sid, d in df.groupby("subject", sort=False):
        d = d.set_index("timestamp").sort_index()
        s = F.regularize(d.glucose)
        if s.notna().sum() < 288 * 3:
            continue
        ds, group = d.dataset.iat[0], d.group.iat[0]
        carbs = d.carbs.fillna(0) if ds in LOGGED_CARBS else None
        ins = d.insulin.fillna(0) if ds in LOGGED_INSULIN else None
        valid = s.dropna().index
        span = valid[-1] - valid[0]
        t_cal, t_test = valid[0] + span * 0.6, valid[0] + span * 0.7
        p_mean, p_std = F.person_stats(s[s.index < t_cal])
        X = F.add_targets(F.make_features(s, carbs, ins, p_mean, p_std, F.DTYPE_CODES.get(group, np.nan)), s)
        X = X[F.has_enough_history(X)]
        X["split"] = np.where(X.index < t_cal, "train", np.where(X.index < t_test, "cal", "test"))
        X["subject"], X["dataset"], X["group"] = sid, ds, group
        parts.append(X.reset_index(names="timestamp"))
    return pd.concat(parts, ignore_index=True)


def masked(X: pd.DataFrame, seed: int) -> pd.DataFrame:
    """Hide some context at random so the models also work for new or partial users."""
    rng = np.random.default_rng(seed)
    X = X.copy()
    n = len(X)
    X.loc[rng.random(n) < 0.3, ["p_mean", "p_std"]] = np.nan
    X.loc[rng.random(n) < 0.3, ["g_24h"] + [f"g_24h_target{h}" for h in F.HORIZONS]] = np.nan
    X.loc[rng.random(n) < 0.2, F.MEAL_FEATURES] = np.nan
    X.loc[rng.random(n) < 0.2, "dtype"] = np.nan
    return X


def sample(df: pd.DataFrame, n: int = TRAIN_ROWS, seed: int = 0) -> pd.DataFrame:
    return df if len(df) <= n else df.sample(n, random_state=seed)


def fit_regressors(tr: pd.DataFrame, horizons=F.HORIZONS, quantiles=True) -> dict:
    models = {}
    for h in horizons:
        d = masked(sample(tr[tr[f"y{h}"].notna()], seed=h), seed=h)
        x, y = d[F.horizon_features(h)], d[f"y{h}"] - d.g_now
        models[f"point_{h}"] = HistGradientBoostingRegressor(**GBM).fit(x, y)
        if quantiles:
            for name, q in QUANTILES.items():
                models[f"{name}_{h}"] = HistGradientBoostingRegressor(loss="quantile", quantile=q, **GBM).fit(x, y)
    return models


def fit_classifiers(tr: pd.DataFrame, names=("hypo60", "high60")) -> dict:
    models = {}
    for name in names:
        keep = tr[name].notna() & ((tr.g_now >= 70) if name == "hypo60" else (tr.g_now <= 250))
        d = masked(sample(tr[keep], seed=7), seed=7)
        models[name] = HistGradientBoostingClassifier(**GBM).fit(d[F.horizon_features(60)], d[name])
    return models


def predict_frame(models: dict, X: pd.DataFrame, offsets: dict | None = None) -> pd.DataFrame:
    out = X[["subject", "dataset", "group", "timestamp", "g_now"]].copy()
    for h in F.HORIZONS:
        x = X[F.horizon_features(h)]
        if f"point_{h}" in models:
            out[f"p{h}"] = models[f"point_{h}"].predict(x) + X.g_now.values
        if f"q10_{h}" in models:
            c = (offsets or {}).get(str(h), 0.0)
            out[f"lo{h}"] = models[f"q10_{h}"].predict(x) + X.g_now.values - c
            out[f"hi{h}"] = models[f"q90_{h}"].predict(x) + X.g_now.values + c
        out[f"y{h}"] = X[f"y{h}"].values
    for name in ("hypo60", "high60"):
        if name in models:
            out[f"prob_{name}"] = models[name].predict_proba(X[F.horizon_features(60)])[:, 1]
            out[name] = X[name].values
    return out


def conformal_offsets(models: dict, cal: pd.DataFrame, alpha: float = 0.2) -> dict:
    raw = predict_frame(models, cal)
    off = {}
    for h in F.HORIZONS:
        d = raw.dropna(subset=[f"y{h}"])
        score = np.maximum(d[f"lo{h}"] - d[f"y{h}"], d[f"y{h}"] - d[f"hi{h}"])
        n = len(score)
        off[str(h)] = float(np.quantile(score, min(1.0, (1 - alpha) * (1 + 1 / n))))
    return off


def evaluate_known(data: pd.DataFrame) -> tuple[list, list, list, dict, pd.DataFrame]:
    tr, cal, te = (data[data.split == s] for s in ("train", "cal", "test"))
    log(f"known-user evaluation: fitting {len(F.HORIZONS) * 3 + 2} models")
    models = fit_regressors(tr) | fit_classifiers(tr)
    offsets = conformal_offsets(models, cal)
    raw = predict_frame(models, te)
    pred = predict_frame(models, te, offsets)
    rows, band_rows, alert_rows = [], [], []
    for grp, g in pred.groupby("group"):
        r = raw[raw.group == grp]
        for h in F.HORIZONS:
            d = g.rename(columns={f"y{h}": "y"})
            d["persistence"] = d.g_now
            for model, col in (("persistence", "persistence"), ("model", f"p{h}")):
                rows.append({"scenario": "known_user", "group": grp, "horizon_min": h, "model": model,
                             **forecast_scores(d, col)})
            ok = d.y.notna()
            band_rows.append({"group": grp, "horizon_min": h,
                              "coverage_raw_pct": float(((r[f"y{h}"] >= r[f"lo{h}"]) & (r[f"y{h}"] <= r[f"hi{h}"]))[ok].mean() * 100),
                              "coverage_calibrated_pct": float(((d.y >= d[f"lo{h}"]) & (d.y <= d[f"hi{h}"]))[ok].mean() * 100),
                              "median_band_width_mgdl": float((d[f"hi{h}"] - d[f"lo{h}"])[ok].median())})
        for name, low in (("hypo60", True), ("high60", False)):
            e = g[g[name].notna() & ((g.g_now >= 70) if low else (g.g_now <= 250))]
            if e[name].sum() < 30:
                continue
            auc = roc_auc_score(e[name], e[f"prob_{name}"])
            for thr in (0.3, 0.5):
                alert_rows.append({"scenario": "known_user", "group": grp, "alert": name, "auroc": auc,
                                   **alert_scores(g, f"prob_{name}", thr, low=low)})
    return rows, band_rows, alert_rows, offsets, pred


def evaluate_new_user(data: pd.DataFrame) -> tuple[list, list]:
    rows, alert_rows = [], []
    tr_all, te_all = data[data.split == "train"], data[data.split == "test"]
    preds = []
    for ds in data.dataset.unique():
        log(f"new-user evaluation: leaving out {ds}")
        tr = tr_all[tr_all.dataset != ds]
        models = fit_regressors(tr, horizons=(30, 60), quantiles=False) | fit_classifiers(tr, names=("hypo60",))
        te = te_all[te_all.dataset == ds]
        day1 = te.copy()
        day1[DAY1_HIDDEN] = np.nan
        p1 = predict_frame(models, day1).assign(scenario="new_user_day1")
        p2 = predict_frame(models, te).assign(scenario="new_user_after_days")
        preds += [p1, p2]
    pred = pd.concat(preds, ignore_index=True)
    for (scn, grp), g in pred.groupby(["scenario", "group"]):
        for h in (30, 60):
            d = g.rename(columns={f"y{h}": "y"})
            rows.append({"scenario": scn, "group": grp, "horizon_min": h, "model": "model", **forecast_scores(d, f"p{h}")})
        e = g[g.hypo60.notna() & (g.g_now >= 70)]
        if e.hypo60.sum() >= 30:
            auc = roc_auc_score(e.hypo60, e.prob_hypo60)
            for thr in (0.3, 0.5):
                alert_rows.append({"scenario": scn, "group": grp, "alert": "hypo60", "auroc": auc,
                                   **alert_scores(g, "prob_hypo60", thr, low=True)})
    return rows, alert_rows


def example_traces(pred: pd.DataFrame, data: pd.DataFrame, n: int = 3) -> list[dict]:
    """Moments where the hypo alert fired well before a real hypo, for the presentation chart."""
    out = []
    cand = pred[(pred.group == "T1D") & (pred.prob_hypo60 > 0.5) & (pred.g_now.between(110, 170))]
    cand = cand[cand.hypo60 == 1].sort_values("prob_hypo60", ascending=False)
    used = set()
    for _, r in cand.iterrows():
        if r.subject in used:
            continue
        s = data[data.subject == r.subject].set_index("timestamp").g_now
        t0 = r.timestamp
        window = s[t0 - pd.Timedelta("3h"): t0 + pd.Timedelta("2h")]
        if window.isna().any() or len(window) < 55 or window[t0:].min() >= 70:
            continue
        first_low = window[t0:][window[t0:] < 70].index[0]
        out.append({
            "subject": r.subject, "dataset": r.dataset, "t0": str(t0),
            "minutes_before_hypo": (first_low - t0).total_seconds() / 60,
            "prob_hypo60": float(r.prob_hypo60),
            "actual": [{"t": str(t), "g": float(v)} for t, v in window.items()],
            "forecast": [{"t": str(t0)} | {"h": 0, "median": float(r.g_now), "lo": float(r.g_now), "hi": float(r.g_now)}] + [
                {"t": str(t0 + pd.Timedelta(minutes=h)), "h": h, "median": float(r[f"p{h}"]),
                 "lo": float(r[f"lo{h}"]), "hi": float(r[f"hi{h}"])} for h in F.HORIZONS],
        })
        used.add(r.subject)
        if len(out) == n:
            break
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default=str(ROOT.parent / "data/external/cgm_harmonized.parquet"))
    ap.add_argument("--out", default=str(ROOT / "models"))
    ap.add_argument("--presentation", default=str(ROOT.parent / "presentation/data"))
    ap.add_argument("--skip-new-user", action="store_true", help="faster: skip the leave-one-dataset-out evaluation")
    args = ap.parse_args()
    out, pres = Path(args.out), Path(args.presentation)
    out.mkdir(parents=True, exist_ok=True)
    pres.mkdir(parents=True, exist_ok=True)

    log("building features")
    data = build_dataset(pd.read_parquet(args.data))
    log(f"{data.subject.nunique()} recordings, {len(data):,} usable 5-min windows")
    composition = (data.groupby(["dataset", "group"])
                   .agg(recordings=("subject", "nunique"), windows=("g_now", "size")).reset_index())
    composition["days"] = (composition.windows / 288).round(0)
    composition.to_csv(pres / "datasets.csv", index=False)

    rows, band_rows, alert_rows, offsets, pred = evaluate_known(data)
    if not args.skip_new_user:
        r2, a2 = evaluate_new_user(data)
        rows += r2
        alert_rows += a2
    pd.DataFrame(rows).to_csv(pres / "forecast_metrics.csv", index=False)
    pd.DataFrame(band_rows).to_csv(pres / "band_calibration.csv", index=False)
    pd.DataFrame(alert_rows).to_csv(pres / "alert_metrics.csv", index=False)
    (pres / "example_forecasts.json").write_text(json.dumps(example_traces(pred, data), indent=1))

    log("final fit on all data")
    final = fit_regressors(data) | fit_classifiers(data)
    joblib.dump(final, out / "glyco_models.joblib", compress=3)
    fm = pd.DataFrame(rows)
    am = pd.DataFrame(alert_rows)
    meta = {
        "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "sklearn_version": sklearn.__version__,
        "horizons_min": list(F.HORIZONS),
        "features": {str(h): F.horizon_features(h) for h in F.HORIZONS},
        "conformal_offsets_mgdl": offsets,
        "band": "80 % interval (10th-90th percentile + conformal offset)",
        "alert_thresholds": {"hypo60": 0.5, "high60": 0.5},
        "training_data": composition.to_dict(orient="records"),
        "metrics_known_user": fm[fm.scenario == "known_user"].to_dict(orient="records"),
        "metrics_new_user": fm[fm.scenario != "known_user"].to_dict(orient="records"),
        "alerts": am.to_dict(orient="records"),
    }
    (out / "metadata.json").write_text(json.dumps(meta, indent=1, default=float))
    log(f"saved {len(final)} models to {out}")


if __name__ == "__main__":
    main()
