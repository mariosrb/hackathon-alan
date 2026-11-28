"""Does a time-series foundation model beat (or help) our gradient boosting model?

Chronos-2 (Amazon, Apache-2.0) is used zero-shot: it never saw our data, it only gets the
last 24 h of each person's glucose. Scored on random windows from the test part of every
type 1 person and of our friend, against the gradient boosting model trained on the
train parts (variant "delta + history3h + person" from experiments.py), and the average
of the two.

Usage: pip install "chronos-forecasting>=2.0" && python ml/foundation_test.py
"""
import numpy as np
import pandas as pd
import torch
from chronos import Chronos2Pipeline
from sklearn.ensemble import HistGradientBoostingRegressor

from datasets import EXT
from experiments import BASE, HIST, PERSON, build

N_WINDOWS = 3000
CONTEXT = 288  # 24 h of 5-min readings

df = pd.read_parquet(EXT / "cgm_harmonized.parquet")
df = df[df.group.isin(["T1D", "friend"])]
data = build(df)
cols = BASE + HIST + PERSON
series = {sid: d.set_index("timestamp").glucose.resample("5min").mean().interpolate(limit=3, limit_area="inside")
          for sid, d in df.groupby("subject")}

test = data[(data.split == "test") & data.y30.notna() & data.y60.notna()]
sample = pd.concat([test[test.group == "T1D"].sample(N_WINDOWS, random_state=1),
                    test[test.group == "friend"].sample(min(1000, (test.group == "friend").sum()), random_state=1)])

for h in (30, 60):
    tr = data[(data.split == "train") & data[f"y{h}"].notna()].sample(300_000, random_state=0)
    x = cols + [f"g_24h_target{h}"]
    gb = HistGradientBoostingRegressor(max_iter=400, learning_rate=0.05, max_leaf_nodes=63).fit(tr[x], tr[f"y{h}"] - tr.g_0)
    sample[f"gboost{h}"] = gb.predict(sample[x]) + sample.g_0

contexts, keep = [], []
for i, r in sample.iterrows():
    ctx = series[r.subject][:r.timestamp].iloc[-CONTEXT:].to_numpy(dtype="float32")
    if np.isnan(ctx[-12:]).any():
        continue
    contexts.append(torch.tensor(ctx))
    keep.append(i)
sample = sample.loc[keep]

device = "mps" if torch.backends.mps.is_available() else "cpu"
pipe = Chronos2Pipeline.from_pretrained("amazon/chronos-2", device_map=device)
q_all = []
for b in range(0, len(contexts), 256):
    q, _ = pipe.predict_quantiles(contexts[b:b + 256], prediction_length=12, quantile_levels=[0.1, 0.5, 0.9])
    q_all += [t[0].cpu().numpy() for t in q]  # (12 steps, 3 quantiles)
q_all = np.stack(q_all)
for h, k in ((30, 6), (60, 12)):
    sample[f"chronos{h}"] = q_all[:, k - 1, 1]
    sample[f"lo{h}"], sample[f"hi{h}"] = q_all[:, k - 1, 0], q_all[:, k - 1, 2]
    sample[f"ensemble{h}"] = (sample[f"chronos{h}"] + sample[f"gboost{h}"]) / 2

rows = []
for grp, s in sample.groupby("group"):
    for h in (30, 60):
        y = s[f"y{h}"]
        r = {"group": grp, "h": h, "windows": len(s)}
        for m in ("persistence", "gboost", "chronos", "ensemble"):
            p = s.g_0 if m == "persistence" else s[f"{m}{h}"]
            r[m] = np.sqrt(((p - y) ** 2).mean())
        r["chronos 80% band coverage"] = ((y >= s[f"lo{h}"]) & (y <= s[f"hi{h}"])).mean()
        rows.append(r)
print(pd.DataFrame(rows).round(2).to_string(index=False))
