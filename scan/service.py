"""Barcode -> product -> colour and numbers for the app."""
from . import openfoodfacts, rating
from .models import MealPayload, ScannedProduct


def scan(barcode: str, portion: float | None = None, glucose_mgdl: float | None = None,
         lang: str = "fr") -> ScannedProduct:
    """portion: grams (or ml) eaten, else the label's serving. glucose_mgdl: current glucose, if known,
    so a low person is told how much of a sweet product treats the low.
    lang: "fr" or "en"; the cached product is language-neutral and rendered here."""
    en = lang == "en"
    product = openfoodfacts.fetch(barcode)
    chosen = rating.choose_portion(product, portion, lang)
    per_portion = rating.per_portion(product, chosen)
    shown = (product.name_en if en and product.name_en else product.name)
    name = " ".join(x for x in (shown, f"({product.brand})" if product.brand else "") if x)
    return ScannedProduct(
        barcode=product.barcode,
        name=shown,
        brand=product.brand,
        quantity=product.quantity,
        image_url=product.image_url,
        nutriscore=product.nutriscore,
        rating=rating.rate(product, chosen, glucose_mgdl, lang),
        portion=chosen,
        portion_options=rating.portion_options(product, chosen, lang),
        per_portion=per_portion,
        per_100=rating.per_100(product),
        log_meal=(MealPayload(carbs_g=per_portion.carbs_g, description=f"{name}, {chosen.label}"[:200])
                  if per_portion.carbs_g is not None else None),
        source_url=(f"https://world.openfoodfacts.org/product/{product.barcode}" if en
                    else f"https://fr.openfoodfacts.org/produit/{product.barcode}"),
    )
