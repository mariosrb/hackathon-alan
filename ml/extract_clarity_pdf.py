"""Reconstruct 5-min CGM readings from a Dexcom Clarity PDF report ("Daily" pages).

Clarity draws each day's glucose trace as vector Bezier paths: one segment per sensor
reading, so the segment end points are the readings. Each chart also draws its 70 and
180 mg/dL target lines, which give an exact per-chart y calibration.

Usage:
    python ml/extract_clarity_pdf.py report.pdf data/private/cgm_from_pdf.csv

Prefer the raw CSV export from clarity.dexcom.eu when you have it; this is the fallback.
"""
import re
import sys
from datetime import datetime, timedelta

import pandas as pd
import pymupdf

CURVE = (0.13, 0.13, 0.13)   # dark grey glucose trace
LINE_70 = (1.0, 0.29, 0.2)   # red low line
LINE_180 = (1.0, 0.66, 0.28)  # orange high line
X_START, X_END = 50.775, 508.663  # 00:00 and 24:00 on the day axis (pt)
DATE_RE = re.compile(r"^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), (\w{3} \d{1,2}, \d{4})$")


def rgb(d, key):
    return tuple(round(x, 2) for x in (d.get(key) or ()))


def extract(pdf_path):
    rows = []
    for page in pymupdf.open(pdf_path):
        heads = []
        for b in page.get_text("blocks"):
            m = DATE_RE.match(b[4].strip())
            if m:
                heads.append((b[1], datetime.strptime(m.group(2), "%b %d, %Y")))
        if not heads or "Daily View" not in page.get_text():
            continue
        heads.sort()
        bounds = [(y, day, heads[i + 1][0] if i + 1 < len(heads) else 1e9) for i, (y, day) in enumerate(heads)]
        drawings = page.get_drawings()
        for y0, day, y1 in bounds:
            inside = [d for d in drawings if y0 < (d["rect"].y0 + d["rect"].y1) / 2 < y1]
            y70 = next(d["rect"].y0 for d in inside if d["type"] == "s" and rgb(d, "color") == LINE_70)
            y180 = next(d["rect"].y0 for d in inside if d["type"] == "s" and rgb(d, "color") == LINE_180)
            scale = 110.0 / (y70 - y180)  # mg/dL per pt
            for seg_id, d in enumerate(x for x in inside if rgb(x, "color") == CURVE and x["items"][0][0] == "c"):
                pts = [d["items"][0][1]] + [it[-1] for it in d["items"]]
                for p in pts:
                    minutes = (p.x - X_START) / (X_END - X_START) * 1440
                    rows.append({
                        "timestamp": day + timedelta(minutes=minutes),
                        "glucose_mgdl": 70 + (y70 - p.y) * scale,
                        "segment": f"{day:%Y%m%d}-{seg_id}",
                    })
    df = pd.DataFrame(rows).sort_values("timestamp")
    # snap to the 5-min grid; Clarity clips the trace at 40 and 400 mg/dL
    df["timestamp"] = df["timestamp"].dt.round("5min")
    df = df.groupby("timestamp", as_index=False).agg(glucose_mgdl=("glucose_mgdl", "mean"), segment=("segment", "first"))
    df["glucose_mgdl"] = df["glucose_mgdl"].clip(40, 400).round(1)
    return df


if __name__ == "__main__":
    out = extract(sys.argv[1])
    out.to_csv(sys.argv[2], index=False)
    print(f"{len(out)} readings, {out.timestamp.min()} -> {out.timestamp.max()}")
