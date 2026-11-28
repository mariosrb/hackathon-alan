"""Nutrition values from the official French food table (ANSES CIQUAL 2020).

Claude names each food and guesses its carbs per 100 g; this module looks the food up in
CIQUAL so the numbers shown to the user come from the reference table, not from the model.
When no CIQUAL food both matches the name and agrees with Claude's guess, the item keeps
Claude's estimate and is flagged as such.
"""
import csv
import math
import re
import unicodedata
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from rapidfuzz import fuzz, process

DATA = Path(__file__).parent / "data" / "ciqual_2020.csv"
NUTRIENTS = ("carbs", "sugars", "fiber", "protein", "fat", "kcal")


@dataclass(frozen=True)
class Food:
    code: str
    name: str
    group: str
    carbs: float
    sugars: float | None
    fiber: float | None
    protein: float | None
    fat: float | None
    kcal: float | None


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFKD", text.lower())
    text = "".join(c for c in text if not unicodedata.combining(c))
    return " ".join(_stem(w) for w in re.sub(r"[^a-z0-9]+", " ", text).split())


def _stem(word: str) -> str:
    """Crude French stem so plural and gender agree: cuits, cuite, cuites -> cuit."""
    if len(word) > 3 and word[-1] in "sx":
        word = word[:-1]
    if len(word) > 3 and word[-1] == "e":
        word = word[:-1]
    return word


def _num(v: str) -> float | None:
    return float(v) if v not in ("", None) else None


@lru_cache(maxsize=1)
def foods() -> tuple[Food, ...]:
    with DATA.open(encoding="utf-8") as f:
        return tuple(
            Food(r["code"], r["name"], r["group"], float(r["carbs"]),
                 *(_num(r[k]) for k in ("sugars", "fiber", "protein", "fat", "kcal")))
            for r in csv.DictReader(f)
        )


@lru_cache(maxsize=1)
def _index() -> tuple[str, ...]:
    return tuple(normalize(f.name) for f in foods())


# Shapes of pasta are not in CIQUAL, only "pâtes"
SYNONYMS = {normalize(w): normalize("pâtes") for w in (
    "penne", "spaghetti", "tagliatelles", "fusilli", "macaroni", "coquillettes", "linguine", "farfalle", "rigatoni")}
# Niche variants that should only win when the query asks for them
NICHE = tuple(normalize(w) for w in (
    "sans gluten", "sans sel", "enrichi", "allégé", "bio", "à teneur réduite", "pour bébé", "végétal"))
GENERIC = tuple(normalize(w) for w in ("standard", "courante", "aliment moyen", "sans précision", "nature"))


def _query(text: str) -> str:
    return " ".join(SYNONYMS.get(w, w) for w in normalize(text).split())


def search(query: str, limit: int = 8) -> list[tuple[Food, float]]:
    """Best CIQUAL foods for a name, score 0-100.

    The score mixes subset match and length similarity, so "pates seches cuites" prefers the
    plain pasta over a long stuffed-pasta name; niche variants lose a few points unless asked for.
    """
    q = _query(query)
    hits = process.extract(q, _index(), scorer=fuzz.token_set_ratio, limit=limit * 4)
    scored = []
    for _, s, i in hits:
        name = _index()[i]
        score = 0.6 * s + 0.4 * fuzz.token_sort_ratio(q, name)
        score -= sum(6 for n in NICHE if n in name and n not in q)
        score += sum(2 for g in GENERIC if g in name)
        scored.append((foods()[i], score))
    return sorted(scored, key=lambda x: -x[1])[:limit]


def lookup(query: str, model_carbs_per_100g: float) -> Food | None:
    """CIQUAL food for this item, or None when nothing matches the name AND Claude's carbs.

    Candidates are tried in name order; the first one whose carbs agree with Claude's guess
    wins. A disagreement usually means a wrong match (raw vs cooked, fried fish vs fries),
    so the item then keeps Claude's estimate and is flagged as an estimate.
    """
    candidates = search(query)
    if not candidates:
        return None
    best = candidates[0][1]
    tolerance = max(5.0, 0.35 * model_carbs_per_100g)
    for food, score in candidates:
        if score < max(75, best - 12):
            break
        if abs(food.carbs - model_carbs_per_100g) <= tolerance:
            return food
    return None


def per_portion(per_100g: float | None, grams: float) -> float | None:
    if per_100g is None or math.isnan(per_100g):
        return None
    return round(per_100g * grams / 100, 1)
