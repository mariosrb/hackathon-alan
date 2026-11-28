"""Product lookup by barcode in Open Food Facts (open database, no key, ODbL licence).

https://openfoodfacts.github.io/openfoodfacts-server/api/  (read limit: 100 product requests per minute)
"""
import json
import re
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from functools import lru_cache

URL = "https://world.openfoodfacts.org/api/v2/product/{code}.json?fields={fields}"
FIELDS = ("code,product_name,product_name_fr,product_name_en,brands,quantity,serving_size,serving_quantity,"
          "serving_quantity_unit,categories_tags,nutriments,nutriscore_grade,image_front_small_url")
# Open Food Facts asks every client to identify itself
USER_AGENT = "MoDiabete/0.1 (hackathon prototype)"


class ProductNotFound(LookupError):
    pass


class LookupFailed(RuntimeError):
    """The message is French; `kind` ("http" or "network") and `status` let the API translate it."""

    def __init__(self, message: str, kind: str = "network", status: int | None = None):
        super().__init__(message)
        self.kind, self.status = kind, status


@dataclass(frozen=True)
class Product:
    barcode: str
    name: str
    brand: str | None
    quantity: str | None
    image_url: str | None
    categories: tuple[str, ...]
    is_drink: bool
    serving_g: float | None  # grams or ml of one serving, as printed on the label
    serving_label: str | None
    nutriscore: str | None
    # per 100 g (or 100 ml for drinks); None when the label does not say
    carbs: float | None
    sugars: float | None
    fiber: float | None
    protein: float | None
    fat: float | None
    kcal: float | None
    name_en: str | None = None  # English name from Open Food Facts, when it has one


def valid_barcode(code: str) -> bool:
    return bool(re.fullmatch(r"\d{8,14}", code))


def _num(v) -> float | None:
    try:
        return float(v) if v not in (None, "") else None
    except (TypeError, ValueError):
        return None


def parse(code: str, p: dict) -> Product:
    n = p.get("nutriments") or {}
    categories = tuple(c for c in p.get("categories_tags") or [] if isinstance(c, str))
    quantity = p.get("quantity") or ""
    # a drink is rated per 100 ml and with stricter sugar limits: liquid sugar raises glucose fastest
    is_drink = "en:beverages" in categories or bool(re.search(r"\d\s*[mc]?l\b", quantity.lower()))
    return Product(
        barcode=code,
        name=(p.get("product_name_fr") or p.get("product_name") or "Produit sans nom").strip(),
        brand=(p.get("brands") or "").split(",")[0].strip() or None,
        quantity=quantity or None,
        image_url=p.get("image_front_small_url"),
        categories=categories,
        is_drink=is_drink,
        serving_g=_num(p.get("serving_quantity")),
        serving_label=p.get("serving_size"),
        nutriscore=(p.get("nutriscore_grade") or None) if p.get("nutriscore_grade") in tuple("abcde") else None,
        carbs=_num(n.get("carbohydrates_100g")),
        sugars=_num(n.get("sugars_100g")),
        fiber=_num(n.get("fiber_100g")),
        protein=_num(n.get("proteins_100g")),
        fat=_num(n.get("fat_100g")),
        kcal=_num(n.get("energy-kcal_100g")),
        name_en=(p.get("product_name_en") or "").strip() or None,
    )


@lru_cache(maxsize=2048)
def fetch(code: str) -> Product:
    """Product for a barcode. Cached in memory: a product's label does not change during the demo."""
    req = urllib.request.Request(URL.format(code=code, fields=FIELDS), headers={"User-Agent": USER_AGENT})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=10) as r:
                data = json.load(r)
            break
        except urllib.error.HTTPError as e:
            if e.code == 404:
                raise ProductNotFound(code) from None
            if e.code == 429 and attempt < 2:  # rate limit: wait a little and try again
                time.sleep(2 * (attempt + 1))
                continue
            raise LookupFailed(f"Open Food Facts a répondu une erreur ({e.code}). Réessaie dans un instant.",
                              "http", e.code) from e
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:
            raise LookupFailed("Impossible de joindre Open Food Facts. Vérifie la connexion.", "network") from e
    if data.get("status") != 1 or not data.get("product"):
        raise ProductNotFound(code)
    return parse(code, data["product"])
