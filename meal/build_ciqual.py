"""Turn the official ANSES CIQUAL 2020 Excel table into the compact CSV the meal API reads.

Source: https://www.data.gouv.fr/datasets/5369a15fa3a729239d2065b7 (Licence Ouverte / Etalab).
Usage: python meal/build_ciqual.py "Table Ciqual 2020_FR_2020 07 07.xls" meal/data/ciqual_2020.csv
"""
import sys

import numpy as np
import pandas as pd

COLUMNS = {
    "alim_code": "code",
    "alim_nom_fr": "name",
    "alim_grp_nom_fr": "group",
    "alim_ssgrp_nom_fr": "subgroup",
    "Energie, Règlement UE N° 1169/2011 (kcal/100 g)": "kcal",
    "Glucides (g/100 g)": "carbs",
    "Sucres (g/100 g)": "sugars",
    "Fibres alimentaires (g/100 g)": "fiber",
    "Protéines, N x facteur de Jones (g/100 g)": "protein",
    "Lipides (g/100 g)": "fat",
}


def to_number(v):
    """CIQUAL writes '12,3', '< 0,5', 'traces' or '-' (unknown)."""
    if not isinstance(v, str) or v.strip() in ("", "-"):
        return np.nan
    v = v.strip().replace(",", ".")
    if v == "traces":
        return 0.0
    if v.startswith("<"):
        return float(v[1:]) / 2
    return float(v)


df = pd.read_excel(sys.argv[1], dtype=str)[list(COLUMNS)].rename(columns=COLUMNS)
for c in ("kcal", "carbs", "sugars", "fiber", "protein", "fat"):
    df[c] = df[c].map(to_number).round(2)
df["name"] = df["name"].str.strip()
df = df.dropna(subset=["carbs"]).sort_values("code")
df.to_csv(sys.argv[2], index=False)
print(f"{len(df)} foods with a carbohydrate value -> {sys.argv[2]}")
