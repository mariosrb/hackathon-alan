"""Load every CGM source into one long table on a 5-minute grid.

Columns: dataset, subject, group, timestamp, glucose, carbs, insulin, hr, steps
(carbs/insulin/hr/steps are NaN when a source does not record them).

Sources (download with ml/download_datasets.sh):
    hupa_ucm   25 T1D, FreeStyle Libre 2 + Fitbit, insulin, carbs     CC BY 4.0
    azt1d      25 T1D, Dexcom G6 + Tandem pump, insulin, carbs        CC BY 4.0
    shanghai   T1D and T2D inpatient stays, 15-min CGM                CC BY 4.0
    big_ideas  16 normal/prediabetic adults, Dexcom G6 (Clarity CSV)  ODC-By
    cgmacros   45 healthy/prediabetic/T2D, Dexcom G7, logged meals    CC BY-NC-SA 4.0
    friend     data/private/cgm_from_pdf.csv or a Clarity CSV export (private, never committed)

Usage: python ml/datasets.py   -> writes data/external/cgm_harmonized.parquet
"""
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
EXT = ROOT / "data" / "external"
PRIVATE = ROOT / "data" / "private"
COLS = ["glucose", "carbs", "insulin", "hr", "steps"]


def to_grid(df, dataset, subject, group):
    """Average onto a 5-min grid; sums for carbs/insulin/steps."""
    df = df.dropna(subset=["timestamp"]).set_index("timestamp").sort_index()
    for c in COLS:
        if c not in df:
            df[c] = np.nan
    agg = {"glucose": "mean", "hr": "mean", "carbs": "sum", "insulin": "sum", "steps": "sum"}
    g = df[COLS].apply(pd.to_numeric, errors="coerce").resample("5min").agg(agg)
    for c in ("carbs", "insulin", "steps"):  # keep NaN when the source never records it
        if df[c].isna().all():
            g[c] = np.nan
    g = g.reset_index()
    g.insert(0, "group", group)
    g.insert(0, "subject", f"{dataset}:{subject}")
    g.insert(0, "dataset", dataset)
    return g


def read_clarity_csv(path):
    """Dexcom Clarity CSV export -> DataFrame(timestamp, glucose). Columns are read by position
    because Clarity translates headers; 'Low'/'High' become 40/400; mmol/L is converted."""
    raw = pd.read_csv(path, dtype=str)
    mmol = "mmol" in raw.columns[7].lower()
    egv = raw[raw.iloc[:, 2].str.upper().eq("EGV")]
    val = egv.iloc[:, 7].replace({"Low": "40", "High": "400", "LOW": "40", "HIGH": "400"})
    glucose = pd.to_numeric(val, errors="coerce") * (18.016 if mmol else 1)
    return pd.DataFrame({"timestamp": pd.to_datetime(egv.iloc[:, 1], errors="coerce"), "glucose": glucose.values})


def load_hupa():
    for f in sorted((EXT / "hupa_ucm").glob("HUPA*P.csv")):
        d = pd.read_csv(f, sep=";")
        d = d.rename(columns={"time": "timestamp", "heart_rate": "hr", "carb_input": "carbs", "bolus_volume_delivered": "insulin"})
        d["timestamp"] = pd.to_datetime(d["timestamp"])
        d["carbs"] = d["carbs"] * 10  # HUPA logs carbs in 10 g servings ("raciones")
        yield to_grid(d, "hupa_ucm", f.stem, "T1D")


def load_azt1d():
    for f in sorted((EXT / "azt1d").glob("AZT1D*/CGM Records/Subject */Subject *.csv")):
        d = pd.read_csv(f)
        d = d.rename(columns={"EventDateTime": "timestamp", "CGM": "glucose", "Readings (CGM / BGM)": "glucose",
                              "CarbSize": "carbs", "TotalBolusInsulinDelivered": "insulin"})
        d["timestamp"] = pd.to_datetime(d["timestamp"], errors="coerce")
        d["glucose"] = pd.to_numeric(d["glucose"], errors="coerce").replace(0, np.nan)
        yield to_grid(d, "azt1d", f.stem.replace(" ", ""), "T1D")


def load_shanghai():
    for folder, group in (("Shanghai_T1DM", "T1D"), ("Shanghai_T2DM", "T2D")):
        for f in sorted((EXT / "shanghai" / folder).glob("*.xls*")):
            d = pd.read_excel(f)
            d = d.rename(columns={"Date": "timestamp", "CGM (mg / dl)": "glucose", "CGM ": "glucose"})
            d["timestamp"] = pd.to_datetime(d["timestamp"], errors="coerce")
            yield to_grid(d[["timestamp", "glucose"]], "shanghai", f.stem, group)


def load_big_ideas():
    demo = pd.read_csv(EXT / "big_ideas" / "Demographics.csv", encoding="utf-8-sig")
    a1c = dict(zip(demo["ID"].astype(int), demo["HbA1c"]))
    for f in sorted((EXT / "big_ideas").glob("Dexcom_*.csv")):
        sid = int(f.stem.split("_")[1])
        group = "prediabetes" if a1c.get(sid, 0) >= 5.7 else "healthy"
        yield to_grid(read_clarity_csv(f), "big_ideas", f"{sid:03d}", group)


def load_cgmacros():
    bio = pd.read_csv(EXT / "cgmacros" / "CGMacros" / "bio.csv")
    a1c = dict(zip(bio["subject"].astype(int), bio["A1c PDL (Lab)"]))
    for f in sorted((EXT / "cgmacros" / "CGMacros").glob("CGMacros-*/CGMacros-*.csv")):
        sid = int(f.stem.split("-")[1])
        x = a1c.get(sid, np.nan)
        group = "T2D" if x >= 6.5 else "prediabetes" if x >= 5.7 else "healthy"
        d = pd.read_csv(f)
        d = d.rename(columns={"Timestamp": "timestamp", "Dexcom GL": "glucose", "HR": "hr", "Carbs": "carbs"})
        d["timestamp"] = pd.to_datetime(d["timestamp"], errors="coerce")
        yield to_grid(d, "cgmacros", f"{sid:03d}", group)


def load_friend():
    csvs = sorted(PRIVATE.glob("clarity_export*.csv"))
    if csvs:  # real Clarity export wins over the PDF reconstruction
        yield to_grid(read_clarity_csv(csvs[-1]), "friend", "dexcom", "friend")
    elif (PRIVATE / "cgm_from_pdf.csv").exists():
        d = pd.read_csv(PRIVATE / "cgm_from_pdf.csv", parse_dates=["timestamp"]).rename(columns={"glucose_mgdl": "glucose"})
        yield to_grid(d, "friend", "dexcom_pdf", "friend")


LOADERS = [load_friend, load_hupa, load_azt1d, load_shanghai, load_big_ideas, load_cgmacros]


def load_all():
    parts = []
    for loader in LOADERS:
        try:
            parts.extend(loader())
        except FileNotFoundError as e:
            print(f"skip {loader.__name__}: {e}")
    df = pd.concat(parts, ignore_index=True)
    df.loc[(df.glucose < 39) | (df.glucose > 450), "glucose"] = np.nan
    return df


if __name__ == "__main__":
    df = load_all()
    out = EXT / "cgm_harmonized.parquet"
    df.to_parquet(out, index=False)
    ok = df.dropna(subset=["glucose"])
    summary = ok.groupby(["dataset", "group"]).agg(subjects=("subject", "nunique"), readings=("glucose", "size"),
                                                   mean_mgdl=("glucose", "mean"))
    summary["days"] = (summary.readings / 288).round(0)
    print(summary.round(1).to_string())
    print(f"\n{ok.subject.nunique()} subjects, {len(ok)/288:,.0f} days of CGM -> {out}")
