"""Traffic-light rating of a product for blood glucose. Pure rules, no model call: instant,
reproducible, and every colour comes with the reason that produced it.

What raises glucose is the carbohydrate eaten, and how fast it gets into the blood. So the rules
look at the carbs and sugars of the PORTION actually eaten, at how much of the product is sugar,
and treat sugary drinks apart (liquid sugar raises glucose fastest). Colours for a person with
type 1 diabetes:

  rouge  "À éviter"   sugary drink (>= 5 g of sugar per 100 ml), mostly sugar (>= 30 g per 100 g),
                      or >= 25 g of sugar in the portion
  jaune  "À modérer"  >= 15 g of carbs or >= 8 g of sugar in the portion, >= 15 g of sugar per 100 g,
                      or a lightly sweet drink (>= 2.5 g per 100 ml): fine, but count its carbs
  vert   "Bon choix"  below all of that: little effect on glucose
  gris                no carbohydrate value on the label

It informs a choice and never gives an insulin dose.
"""
from .models import Nutrients, Portion, PortionOption, Rating
from .openfoodfacts import Product

DRINK_RED, DRINK_YELLOW = 5.0, 2.5  # g of sugar per 100 ml
SUGAR_RED_100, SUGAR_YELLOW_100 = 30.0, 15.0  # g of sugar per 100 g
SUGAR_RED_PORTION, SUGAR_YELLOW_PORTION = 25.0, 8.0  # g of sugar in the portion
CARBS_YELLOW_PORTION = 15.0  # g of carbs in the portion
FIBER_SLOW = 6.0  # g per 100 g
HYPO_MGDL, HYPO_SUGAR_G = 70, 15.0  # the "15 g of fast sugar" rule

# Usual portion when the label gives none (first match wins)
DEFAULT_PORTIONS = (
    ("en:beverages", 250, "1 verre (250 ml)", "1 glass (250 ml)"),
    ("en:sweet-spreads", 15, "1 cuillère (15 g)", "1 spoonful (15 g)"),
    ("en:breakfast-cereals", 40, "1 bol (40 g)", "1 bowl (40 g)"),
    ("en:biscuits", 20, "2 biscuits (20 g)", "2 cookies (20 g)"),
    ("en:chocolates", 20, "2 carrés (20 g)", "2 squares (20 g)"),
    ("en:candies", 20, "quelques bonbons (20 g)", "a few sweets (20 g)"),
    ("en:breads", 40, "1 morceau de pain (40 g)", "1 piece of bread (40 g)"),
    ("en:yogurts", 125, "1 pot (125 g)", "1 pot (125 g)"),
    ("en:pastas", 80, "1 assiette (80 g crus)", "1 plate (80 g dry)"),
    ("en:rices", 70, "1 assiette (70 g crus)", "1 plate (70 g dry)"),
    ("en:fruits", 150, "1 fruit (150 g)", "1 piece of fruit (150 g)"),
)


def _fmt(x: float, lang: str = "fr") -> str:
    if x >= 10 or x == int(x):
        return f"{x:.0f}"
    return f"{x:.1f}" if lang == "en" else f"{x:.1f}".replace(".", ",")


def choose_portion(p: Product, portion: float | None, lang: str = "fr") -> Portion:
    unit = "ml" if p.is_drink else "g"
    if portion:
        return Portion(amount=portion, unit=unit, label=f"{_fmt(portion, lang)} {unit}", source="choisie")
    if p.serving_g and 0 < p.serving_g <= 2000:
        label = p.serving_label or f"{_fmt(p.serving_g, lang)} {unit}"
        return Portion(amount=p.serving_g, unit=unit, label=label, source="étiquette")
    for category, amount, fr, en in DEFAULT_PORTIONS:
        if category in p.categories:
            return Portion(amount=amount, unit=unit, label=en if lang == "en" else fr, source="portion type")
    return Portion(amount=100, unit=unit, label=f"100 {unit}", source="portion type")


def portion_options(p: Product, current: Portion, lang: str = "fr") -> list[PortionOption]:
    usual = choose_portion(p, None, lang)  # the label's serving, or the usual one for the category
    options = {round(usual.amount): usual.label}
    if current.source == "choisie":
        options.setdefault(round(current.amount), current.label)
    for a in ([250, 330, 500] if p.is_drink else [usual.amount * 2]) + [100]:
        options.setdefault(round(a), f"{_fmt(a, lang)} {current.unit}")
    return [PortionOption(amount=a, label=lbl) for a, lbl in sorted(options.items())]


def per_100(p: Product) -> Nutrients:
    return Nutrients(carbs_g=p.carbs, sugars_g=p.sugars, fiber_g=p.fiber, protein_g=p.protein, fat_g=p.fat,
                     kcal=p.kcal)


def per_portion(p: Product, portion: Portion) -> Nutrients:
    k = portion.amount / 100
    return Nutrients(**{f: (round(v * k, 1) if v is not None else None) for f, v in per_100(p).model_dump().items()})


def speed(p: Product) -> str | None:
    if p.carbs is None or p.carbs < 1:
        return None
    sugar_share = (p.sugars or 0) / p.carbs
    if p.is_drink and (p.sugars or 0) >= DRINK_YELLOW:
        return "rapide"
    # mostly sugar, and not much fat to slow it down (dark chocolate, cheese cake are slower)
    if sugar_share >= 0.5 and (p.sugars or 0) >= SUGAR_YELLOW_100 and (p.fat or 0) < 15:
        return "rapide"
    if (p.fiber or 0) >= FIBER_SLOW or ((p.fat or 0) + (p.protein or 0) >= 20 and sugar_share < 0.3):
        return "lente"
    return "modérée"


def rate(p: Product, portion: Portion, glucose_mgdl: float | None = None, lang: str = "fr") -> Rating:
    en = lang == "en"

    def t(fr: str, e: str) -> str:
        return e if en else fr

    def f(x: float) -> str:
        return _fmt(x, lang)

    if p.carbs is None:
        return Rating(color="gris", label=t("Infos manquantes", "Missing info"), speed=None, reasons=[
            t("L'étiquette de ce produit n'indique pas ses glucides dans Open Food Facts.",
              "This product's label has no carbs listed on Open Food Facts.")],
            headline=t("Je n'ai pas les infos de ce produit. Tu peux prendre ton assiette en photo à la place.",
                       "I don't have this product's info. You can take a photo of your plate instead."))

    unit, s100 = portion.unit, p.sugars
    pp = per_portion(p, portion)
    carbs, sugars = pp.carbs_g or 0.0, pp.sugars_g
    amount = t(f"{carbs:.0f} g de glucides pour {portion.label}", f"{carbs:.0f} g of carbs for {portion.label}")
    reasons: list[str] = []

    if p.is_drink and s100 is not None and s100 >= DRINK_RED:
        color = "rouge"
        headline = t("À éviter : boisson sucrée, elle fait monter ta glycémie très vite.",
                     "Best avoided: a sugary drink, it raises your glucose very fast.")
        reasons = [t(f"{f(s100)} g de sucres pour 100 ml : le sucre liquide passe très vite dans le sang",
                     f"{f(s100)} g of sugar per 100 ml: liquid sugar reaches your blood very fast"),
                   amount, t("Garde-la plutôt pour te resucrer en cas d'hypo",
                             "Keep it for treating a low instead")]
    elif (s100 is not None and s100 >= SUGAR_RED_100) or (sugars is not None and sugars >= SUGAR_RED_PORTION):
        color = "rouge"
        headline = (t("À éviter : beaucoup de sucres rapides, ta glycémie risque de grimper vite.",
                      "Best avoided: lots of fast sugars, your glucose may climb quickly.")
                    if speed(p) == "rapide" else
                    t("À éviter : beaucoup de sucres, ta glycémie risque de bien monter.",
                      "Best avoided: lots of sugar, your glucose may rise a lot."))
        if s100 is not None and s100 >= SUGAR_RED_100:
            reasons.append(t(f"{f(s100)} g de sucres pour 100 {unit} : c'est surtout du sucre",
                             f"{f(s100)} g of sugar per 100 {unit}: it's mostly sugar"))
        reasons.append(t(f"{amount}, dont {f(sugars or 0)} g de sucres", f"{amount}, of which {f(sugars or 0)} g sugars"))
    elif (carbs >= CARBS_YELLOW_PORTION or (sugars is not None and sugars >= SUGAR_YELLOW_PORTION)
          or (s100 is not None and s100 >= (DRINK_YELLOW if p.is_drink else SUGAR_YELLOW_100))):
        color = "jaune"
        sweet = s100 is not None and (s100 >= SUGAR_YELLOW_100 or (sugars or 0) >= SUGAR_YELLOW_PORTION
                                      or (p.is_drink and s100 >= DRINK_YELLOW))
        headline = (t("À modérer : il est assez sucré, garde une petite portion.",
                      "Go easy: it's fairly sweet, keep the portion small.") if sweet
                    else t("À modérer : ça va, mais pense à compter ses glucides.",
                           "Go easy: it's fine, but remember to count its carbs."))
        reasons.append(amount + (t(f", dont {f(sugars)} g de sucres", f", of which {f(sugars)} g sugars")
                                 if sugars is not None else ""))
        if sweet and s100 is not None:
            reasons.append(t(f"{f(s100)} g de sucres pour 100 {unit}", f"{f(s100)} g of sugar per 100 {unit}"))
    else:
        color = "vert"
        headline = t("Bon choix : peu d'effet sur ta glycémie.", "Good choice: little effect on your glucose.")
        reasons.append(t(f"Peu de glucides : {amount}", f"Few carbs: {amount}"))

    if (p.fiber or 0) >= FIBER_SLOW and color != "vert":
        reasons.append(t(f"Riche en fibres ({f(p.fiber)} g pour 100 {unit}) : ça monte plus doucement",
                         f"High in fibre ({f(p.fiber)} g per 100 {unit}): it rises more gently"))
    if s100 is None:
        reasons.append(t("Sucres non indiqués sur l'étiquette", "Sugars not listed on the label"))

    return Rating(color=color, label=t({"vert": "Bon choix", "jaune": "À modérer", "rouge": "À éviter"}[color],
                          {"vert": "Good choice", "jaune": "Go easy", "rouge": "Best avoided"}[color]),
                  headline=headline, reasons=reasons[:3], speed=speed(p), hypo_tip=hypo_tip(p, unit, glucose_mgdl, lang))


def hypo_tip(p: Product, unit: str, glucose_mgdl: float | None, lang: str = "fr") -> str | None:
    """When the person is low, a sweet product becomes useful: say how much makes 15 g of sugar."""
    if glucose_mgdl is None or glucose_mgdl >= HYPO_MGDL or not p.sugars or p.sugars < 5:
        return None
    if (p.fat or 0) >= 15:  # fat slows sugar down: a poor choice to treat a low
        if lang == "en":
            return "Your glucose is low, but this product is fatty: the sugar will be slow. Go for sugar or juice instead."
        return "Ta glycémie est basse, mais ce produit est gras : le sucre passera lentement. Préfère du sucre ou du jus."
    need = HYPO_SUGAR_G / p.sugars * 100
    amt = _fmt(round(need, -1) if need > 50 else need, lang)
    if lang == "en":
        return (f"Your glucose is low: {amt} {unit} of this product gives 15 g of sugar to bring you back up. "
                "Check again in 15 minutes.")
    return (f"Ta glycémie est basse : {amt} {unit} de ce produit "
            f"apportent 15 g de sucre pour te resucrer. Regarde à nouveau dans 15 minutes.")
