"""Evaluate glucose forecasting and early-warning signals on every harmonized CGM source.

Scenarios
  personal   model trained on the first 70 % of the person's own data (a user with history)
  population model trained on the OTHER datasets only (a brand-new user, cold start)
Each person is tested on the last 30 % of their own data, in time order.

Usage: python ml/datasets.py && python ml/evaluate_all.py
"""
import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier, HistGradientBoostingRegressor
from sklearn.linear_model import Ridge
from sklearn.metrics import roc_auc_score

from datasets import EXT

H = {30: 6, 60: 12, 120: 24}
LAGS = 12
RNG = np.random.default_rng(0)


def feats(s):
    X = pd.DataFrame({f"g_{k}": s.shift(k) for k in range(LAGS)})
    for k in (1, 3, 6):
        X[f"d_{k}"] = s - s.shift(k)
    m = s.index.hour * 60 + s.index.minute
    X["tod_sin"], X["tod_cos"] = np.sin(2 * np.pi * m / 1440), np.cos(2 * np.pi * m / 1440)
    return X


F = [f"g_{k}" for k in range(LAGS)] + ["d_1", "d_3", "d_6", "tod_sin", "tod_cos"]
W = ["steps_30", "steps_60", "hr", "hr_d3"]  # wearable features (HUPA-UCM only)


def build(df):
    parts = []
    for sid, d in df.groupby("subject", sort=False):
        d = d.set_index("timestamp").sort_index()
        s = d.glucose.resample("5min").mean().interpolate(limit=3, limit_area="inside")
        if s.notna().sum() < 288 * 3:
            continue
        X = feats(s)
        for h, k in H.items():
            X[f"y{h}"] = s.shift(-k)
        low = (s < 70).astype(float).where(s.notna())
        X["hypo60"] = low[::-1].rolling(12, min_periods=12).max()[::-1].shift(-1)
        steps = d.steps.resample("5min").sum(min_count=1).reindex(s.index)
        hr = d.hr.resample("5min").mean().reindex(s.index)
        X["steps_30"], X["steps_60"] = steps.rolling(6).sum(), steps.rolling(12).sum()
        X["hr"], X["hr_d3"] = hr, hr - hr.shift(3)
        X["carbs"] = d.carbs.resample("5min").sum(min_count=1).reindex(s.index)
        valid = s.dropna().index
        cut = valid[0] + (valid[-1] - valid[0]) * 0.7
        X["split"] = np.where(X.index < cut, "train", "test")
        X["g"], X["subject"], X["dataset"], X["group"] = s, sid, d.dataset.iat[0], d.group.iat[0]
        parts.append(X.reset_index())
    out = pd.concat(parts, ignore_index=True)
    return out[out[F].notna().all(axis=1)]


def sample(df, n=250_000):
    return df if len(df) <= n else df.sample(n, random_state=0)


def forecast(data):
    preds = []
    for h in H:
        y = f"y{h}"
        test = data[(data.split == "test") & data[y].notna()]
        p = test[["subject", "dataset", "group", y]].rename(columns={y: "y"}).assign(h=h)
        p["persistence"] = test.g
        p["personal_ridge"] = np.nan
        for sid, tr in data[(data.split == "train") & data[y].notna()].groupby("subject"):
            m = test.subject == sid
            if len(tr) > 288 and m.any():
                p.loc[m, "personal_ridge"] = Ridge(1.0).fit(tr[F], tr[y]).predict(test.loc[m, F])
        for ds in data.dataset.unique():
            tr = sample(data[(data.dataset != ds) & (data.split == "train") & data[y].notna()])
            m = test.dataset == ds
            p.loc[m, "population_ridge"] = Ridge(1.0).fit(tr[F], tr[y]).predict(test.loc[m, F])
            gb = HistGradientBoostingRegressor(max_iter=200, learning_rate=0.1).fit(tr[F], tr[y])
            p.loc[m, "population_gboost"] = gb.predict(test.loc[m, F])
        preds.append(p)
    return pd.concat(preds, ignore_index=True)


def report_forecast(p):
    models = ["persistence", "personal_ridge", "population_ridge", "population_gboost"]
    rows = []
    for (grp, h), d in p.groupby(["group", "h"]):
        r = {"group": grp, "h": h, "people": d.subject.nunique()}
        for m in models:
            per = d.dropna(subset=[m]).groupby("subject").apply(lambda x: np.sqrt(((x[m] - x.y) ** 2).mean()), include_groups=False)
            r[m] = per.median()
        rows.append(r)
    t = pd.DataFrame(rows)
    print("Median per-person RMSE (mg/dL) on the last 30 % of each person's data")
    print(t.pivot(index=["group", "people"], columns="h", values=models).round(1).to_string(), "\n")


def hypo_alerts(data, thresholds=(0.3, 0.5)):
    d = data[(data.g >= 70) & data.hypo60.notna()]
    test_all = data[data.split == "test"].copy()
    test_all["p"] = np.nan
    print("Hypo warning: P(<70 within 60 min), population model trained on the other datasets")
    for ds in data.dataset.unique():
        tr = sample(d[(d.dataset != ds) & (d.split == "train")])
        clf = HistGradientBoostingClassifier(max_iter=200, learning_rate=0.1).fit(tr[F], tr.hypo60)
        m = test_all.dataset == ds
        test_all.loc[m, "p"] = clf.predict_proba(test_all.loc[m, F])[:, 1]
    for grp, t in test_all.groupby("group"):
        e = t[(t.g >= 70) & t.hypo60.notna()]
        if e.hypo60.sum() < 50:
            continue
        for thr in thresholds:
            lead_list, fired_ok, fired_n, n_ev = [], 0, 0, 0
            for sid, s in t.groupby("subject"):
                s = s.set_index("timestamp")
                low = s.g < 70
                # one episode = first reading <70 after at least 30 min without any
                recent = low.astype(int).rolling("30min", closed="left").max().fillna(0)
                onsets = s.index[low & (recent == 0)]
                alarm = s.p > thr
                starts = s.index[alarm & ~alarm.shift(1, fill_value=False)]
                fired_n += len(starts)
                fired_ok += sum(low[(low.index > a) & (low.index <= a + pd.Timedelta("60min"))].any() for a in starts)
                for o in onsets:
                    n_ev += 1
                    w = alarm[(alarm.index >= o - pd.Timedelta("60min")) & (alarm.index <= o - pd.Timedelta("5min"))]
                    if w.any():
                        lead_list.append((o - w[w].index[0]).total_seconds() / 60)
            print(f"  {grp:7s} p>{thr}  AUROC={roc_auc_score(e.hypo60, e.p):.2f}  hypo episodes={n_ev:4d}  "
                  f"warned >=5 min ahead={len(lead_list) / max(n_ev, 1):4.0%}  median lead={np.median(lead_list):3.0f} min  "
                  f"alarms that were right={fired_ok / max(fired_n, 1):4.0%}  alarms/day={fired_n / (len(t) / 288):.1f}")
    print()


def signals(data):
    print("Early signals, per group (all test + train data)")
    rows = []
    for grp, d in data.groupby("group"):
        r = {"group": grp}
        rate = d.d_3 / 15
        band = d.g.between(100, 180) & d.hypo60.notna()
        r["P(hypo 60min) base"] = d.loc[d.hypo60.notna(), "hypo60"].mean()
        r["falling<=-2"] = d.loc[band & (rate <= -2), "hypo60"].mean()
        r["falling<=-3"] = d.loc[band & (rate <= -3), "hypo60"].mean()
        ev, pre = [], []
        for sid, s in d.groupby("subject"):
            s = s.set_index("timestamp").g
            day = s.index.date
            e = s[(s.index.hour >= 18) & (s.index.hour < 22)].groupby(day[(s.index.hour >= 18) & (s.index.hour < 22)]).max()
            p = s[s.index.hour == 17].groupby(day[s.index.hour == 17]).mean()
            j = pd.concat([p.rename("pre"), e.rename("eve")], axis=1).dropna()
            pre.append(j)
        j = pd.concat(pre)
        r["eve>250 | 17h>180"] = (j.eve[j.pre > 180] > 250).mean()
        r["eve>250 | 17h<140"] = (j.eve[j.pre < 140] > 250).mean()
        r["days"] = len(j)
        rows.append(r)
    print(pd.DataFrame(rows).set_index("group").round(2).to_string(), "\n")


def meal_walk(data):
    d = data[data.dataset == "hupa_ucm"]
    rows = []
    for sid, s in d.groupby("subject"):
        s = s.set_index("timestamp")
        for t in s.index[s.carbs >= 20]:
            win = s.g[t: t + pd.Timedelta("150min")]
            if win.notna().sum() < 25:
                continue
            steps = s.steps_60.get(t + pd.Timedelta("60min"), np.nan)  # steps between t and t+60 min
            if np.isnan(steps):
                continue
            rows.append({"subject": sid, "rise": win.max() - s.g[t], "steps60": steps})
    m = pd.DataFrame(rows)
    m["rise_vs_own_mean"] = m.rise - m.groupby("subject").rise.transform("mean")
    m["activity"] = pd.cut(m.steps60, [-1, 200, 1000, 1e9], labels=["<200 steps", "200-1000", ">1000 steps"])
    print("HUPA-UCM meals >=20 g carbs: glucose rise in the next 2.5 h vs steps in the hour after the meal")
    print(m.groupby("activity", observed=True).agg(meals=("rise", "size"), median_rise=("rise", "median"),
                                                     vs_own_mean=("rise_vs_own_mean", "mean")).round(1).to_string(), "\n")


def wearable_value(data):
    d = data[(data.dataset == "hupa_ucm")].dropna(subset=W)
    print("HUPA-UCM, does adding Fitbit steps + heart rate help the forecast? (RMSE, pooled model)")
    for h in (30, 60):
        y = f"y{h}"
        tr, te = d[(d.split == "train") & d[y].notna()], d[(d.split == "test") & d[y].notna()]
        for name, cols in (("glucose only", F), ("glucose + wearable", F + W)):
            gb = HistGradientBoostingRegressor(max_iter=300, learning_rate=0.05).fit(tr[cols], tr[y])
            print(f"  {h} min  {name:20s} RMSE={np.sqrt(((gb.predict(te[cols]) - te[y]) ** 2).mean()):.1f}")
    print()


if __name__ == "__main__":
    data = build(pd.read_parquet(EXT / "cgm_harmonized.parquet"))
    print(f"{data.subject.nunique()} people, {len(data):,} 5-min windows\n")
    report_forecast(forecast(data))
    hypo_alerts(data)
    signals(data)
    meal_walk(data)
    wearable_value(data)
