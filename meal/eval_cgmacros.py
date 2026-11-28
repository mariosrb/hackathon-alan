"""How close is the photo estimate to the carbs people logged? CGMacros meal photos.

Each CGMacros participant photographed meals and logged their macronutrients. We run the
full pipeline (Claude reading + CIQUAL lookup) on a random sample of lunches and dinners and
compare total carbs with the logged value.

Usage: python -m meal.eval_cgmacros [n_photos]   (needs data/external/cgmacros, see ml/download_datasets.sh)
"""
import csv
import os
import random
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "data" / "external" / "cgmacros" / "CGMacros"
os.environ.setdefault("MEAL_LOG", str(Path(tempfile.gettempdir()) / "meal_eval.jsonl"))

from .service import MealStore  # noqa: E402  (MEAL_LOG must be set first)


def sample(n: int, seed: int = 7) -> list[tuple[str, float, Path]]:
    meals = []
    for f in sorted(ROOT.glob("CGMacros-*/CGMacros-*.csv")):
        with f.open() as fh:
            for r in csv.DictReader(fh):
                kind = (r.get("Meal Type") or "").lower()
                if r.get("Image path") and r.get("Carbs") and kind in ("lunch", "dinner") and float(r["Carbs"]) >= 10:
                    meals.append((f"{f.parent.name} {kind}", float(r["Carbs"]), f.parent / r["Image path"]))
    random.Random(seed).shuffle(meals)
    seen, out = set(), []
    for m in meals:  # at most one meal per participant, for variety
        if m[0].split()[0] not in seen and m[2].exists():
            seen.add(m[0].split()[0])
            out.append(m)
    return out[:n]


def main(n: int):
    store = MealStore()
    meals = sample(n)

    def run(m):
        label, logged, path = m
        t = time.time()
        meal = store.analyze_photo(path.read_bytes())
        return label, logged, meal, time.time() - t

    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(run, meals))
    errors = []
    for label, logged, meal, secs in results:
        est = meal.totals.carbs_g
        errors.append(est - logged)
        grounded = sum(i.source.type == "ciqual" for i in meal.items)
        print(f"{label:22s} logged {logged:5.0f} g  photo {est:5.0f} g  ({meal.dish_name[:40]}, "
              f"{grounded}/{len(meal.items)} CIQUAL, {secs:.0f} s)")
    abs_err = sorted(abs(e) for e in errors)
    logged = [r[1] for r in results]
    print(f"\n{len(errors)} meals | mean absolute error {sum(abs_err) / len(abs_err):.1f} g | "
          f"median {abs_err[len(abs_err) // 2]:.1f} g | mean logged {sum(logged) / len(logged):.0f} g | "
          f"bias {sum(errors) / len(errors):+.1f} g | within 15 g: {sum(e <= 15 for e in abs_err) / len(abs_err):.0%}")


if __name__ == "__main__":
    main(int(sys.argv[1]) if len(sys.argv) > 1 else 16)
