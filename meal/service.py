"""Meal logic: build the list from Claude's reading, recompute on every edit, store meals.

Every number shown to the person is computed here from grams x nutrients per 100 g, so an
edit of a quantity never needs a new model call.
"""
import json
import os
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path

from . import nutrition, vision
from .lang import Bilingual, pick
from .models import (GramsEditor, Meal, MealEvent, MealItem, MoMessage, NewItem, Nutrients, PhotoInfo,
                     SeenItem, Source, Tag, Totals)

LOG = Path(os.getenv("MEAL_LOG", Path(__file__).resolve().parents[1] / "data" / "private" / "meals.jsonl"))
CIQUAL_LABEL = "Table CIQUAL 2020 (ANSES)"
ESTIMATE_LABEL = "Estimation de Mo"
CIQUAL_LABEL_EN = "CIQUAL 2020 table (ANSES)"
ESTIMATE_LABEL_EN = "Mo's estimate"
EDIT_HINT = "Touche une quantité pour la modifier"
EDIT_HINT_EN = "Tap a quantity to edit it"


class MealNotFound(KeyError):
    def text(self, lang: str) -> str:
        return pick(lang, f"Introuvable : {self.args[0]}", f"Not found: {self.args[0]}")


def now() -> datetime:
    return datetime.now(timezone.utc)


def round_grams(g: float) -> int:
    """Estimates are shown rounded (~ 220 g, ~ 15 g), never as a falsely precise 217 g."""
    step = 5 if g < 50 else 10
    return int(max(0, round(g / step) * step))


def _per_100g(food: nutrition.Food | None, model_carbs: float) -> tuple[Nutrients, Source]:
    if food is None:
        return Nutrients(carbs_g=round(max(0.0, model_carbs), 1)), Source(type="estimation", label=ESTIMATE_LABEL)
    kcal = food.kcal
    if kcal is None and None not in (food.protein, food.fat, food.fiber):
        # a few CIQUAL rows lack energy: EU label factors 4 / 4 / 9 / 2 kcal per g
        kcal = round(4 * food.carbs + 4 * food.protein + 9 * food.fat + 2 * food.fiber)
    return (
        Nutrients(carbs_g=food.carbs, sugars_g=food.sugars, fiber_g=food.fiber,
                  protein_g=food.protein, fat_g=food.fat, kcal=kcal),
        Source(type="ciqual", label=CIQUAL_LABEL, ciqual_code=food.code, ciqual_name=food.name),
    )


def _portion(per_100g: Nutrients, grams: int) -> Nutrients:
    return Nutrients(**{k: nutrition.per_portion(v, grams) for k, v in per_100g.model_dump().items()})


def with_grams(item: MealItem, grams: int, user_set: bool) -> MealItem:
    grams = int(grams) if user_set else round_grams(grams)
    low, high = (grams, grams) if user_set else item.grams_range
    return item.model_copy(update={
        "grams": grams,
        "grams_range": (min(low, grams), max(high, grams)),
        "grams_display": f"{grams} g" if user_set else f"~ {grams} g",
        "user_set": user_set,
        "confidence": "haute" if user_set else item.confidence,
        "nutrients": _portion(item.per_100g, grams),
        "editor": GramsEditor(max=max(500, grams * 3), step=5 if grams < 100 else 10),
    })


def build_item(seen: SeenItem | NewItem, item_id: str, origin: str, tag: Tag | None) -> MealItem:
    food = nutrition.lookup(seen.ciqual_query, seen.carbs_per_100g)
    per_100g, source = _per_100g(food, seen.carbs_per_100g)
    low, high = sorted((round_grams(seen.grams_low), round_grams(seen.grams_high)))
    item = MealItem(
        id=item_id, name=seen.name.strip(), name_en=(seen.name_en or "").strip() or None, tag=tag, grams=0, grams_range=(low, high), grams_display="",
        user_set=False, confidence=seen.confidence, origin=origin, per_100g=per_100g, nutrients=Nutrients(),
        source=source, editor=GramsEditor(max=500, step=10),
    )
    return with_grams(item, max(seen.grams, 0), user_set=False)


def spread_tags(tags: list[Tag]) -> list[Tag]:
    """Keep labels inside the photo and stop two of them from sitting on top of each other."""
    out = [Tag(label=t.label, label_en=t.label_en, x=min(max(t.x, 12.0), 88.0), y=min(max(t.y, 8.0), 92.0))
           for t in tags]
    for _ in range(20):
        moved = False
        for i in range(len(out)):
            for j in range(i + 1, len(out)):
                a, b = out[i], out[j]
                if abs(a.x - b.x) < 22 and abs(a.y - b.y) < 9:
                    shift = (9 - abs(a.y - b.y)) / 2 + 0.5
                    up, down = (a, b) if a.y <= b.y else (b, a)
                    up.y, down.y = max(8.0, up.y - shift), min(92.0, down.y + shift)
                    moved = True
        if not moved:
            break
    return [Tag(label=t.label, label_en=t.label_en, x=round(t.x, 1), y=round(t.y, 1)) for t in out]


def totals(items: list[MealItem]) -> Totals:
    def total(key: str) -> float | None:
        """None as soon as one item lacks the value: a partial sum would look complete."""
        values = [getattr(i.nutrients, key) for i in items]
        return round(sum(values), 1) if values and None not in values else None

    carbs = total("carbs_g") or 0.0
    low = sum((i.per_100g.carbs_g or 0) * i.grams_range[0] / 100 for i in items)
    high = sum((i.per_100g.carbs_g or 0) * i.grams_range[1] / 100 for i in items)
    return Totals(
        carbs_g=carbs,
        carbs_range=(round(low), round(high)),
        carbs_display=f"≈ {round(carbs)} g de glucides",
        nutrients=Nutrients(**{k: total(k) for k in Nutrients.model_fields}),
    )


def _mo(fr: str, en: str) -> MoMessage:
    return MoMessage(message=fr, message_en=en)


def mo_message(is_meal: bool, items: list[MealItem]) -> MoMessage:
    if not is_meal:
        return _mo("Je ne vois pas de repas sur cette photo. Tu peux réessayer en cadrant ton assiette ?",
                   "I can't see a meal in this photo. Can you try again, with your plate in the frame?")
    if not items:
        return _mo("Je ne vois pas bien ce qu'il y a dedans. Dis-moi ce que tu manges, je m'occupe du reste.",
                   "I can't really tell what's inside. Tell me what you're eating and I'll take care of the rest.")
    unsure = [i for i in items if i.confidence == "faible" and not i.user_set]
    if unsure:
        names = " et ".join(i.name.lower() for i in unsure[:2])
        names_en = " and ".join((i.name_en or i.name).lower() for i in unsure[:2])
        return _mo(f"Voilà ce que je vois. Je ne suis pas sûr pour {names}, tu confirmes ?",
                   f"Here's what I see. I'm not sure about {names_en}, do you confirm?")
    return _mo("Voilà ce que je vois. Tu confirmes ?", "Here's what I see. Do you confirm?")


def carbs_display(carbs: float, lang: str = "fr") -> str:
    return f"≈ {round(carbs)} g of carbs" if lang == "en" else f"≈ {round(carbs)} g de glucides"


def localize(meal: Meal, lang: str) -> Meal:
    """The meal as sent to the app: Mo's texts in the request's language (French untouched).
    Names stay French in `name` / `dish_name` with the English ones next to them in `*_en`."""
    if lang != "en":
        return meal
    return meal.model_copy(update={
        "mo": meal.mo.model_copy(update={"message": pick(lang, meal.mo.message, meal.mo.message_en)}),
        "edit_hint": EDIT_HINT_EN,
        "totals": meal.totals.model_copy(update={"carbs_display": carbs_display(meal.totals.carbs_g, lang)}),
        "items": [i.model_copy(update={"source": i.source.model_copy(update={
            "label": CIQUAL_LABEL_EN if i.source.type == "ciqual" else ESTIMATE_LABEL_EN})}) for i in meal.items],
    })


class MealStore:
    """Drafts live in memory; confirmed meals are appended to data/private/meals.jsonl."""

    def __init__(self, log: Path = LOG):
        self.log = log
        self.meals: dict[str, Meal] = {}
        self.lock = threading.Lock()
        if log.exists():
            for line in log.read_text(encoding="utf-8").splitlines():
                meal = Meal.model_validate_json(line)
                self.meals[meal.id] = meal

    def get(self, meal_id: str) -> Meal:
        try:
            return self.meals[meal_id]
        except KeyError:
            raise MealNotFound(meal_id) from None

    def _save(self, meal: Meal, items: list[MealItem] | None = None, **update) -> Meal:
        items = meal.items if items is None else items
        meal = meal.model_copy(update={"items": items, "totals": totals(items), **update})
        meal = meal.model_copy(update={"mo": update.get("mo") or mo_message(meal.is_meal, items)})
        with self.lock:
            self.meals[meal.id] = meal
        return meal

    def analyze_photo(self, raw: bytes) -> Meal:
        reading, width, height = vision.read_photo(raw)
        seen = reading.items if reading.is_meal else []
        tags = spread_tags([Tag(label=s.tag_label, label_en=s.tag_label_en or None, x=s.x, y=s.y) for s in seen])
        items = [build_item(s, f"i{n + 1}", "photo", tag) for n, (s, tag) in enumerate(zip(seen, tags))]
        meal = Meal(
            id=f"m_{uuid.uuid4().hex[:10]}", status="draft", created_at=now(), eaten_at=None,
            is_meal=reading.is_meal, dish_name=reading.dish_name, dish_name_en=reading.dish_name_en or None, photo=PhotoInfo(width=width, height=height),
            items=[], totals=totals([]), mo=MoMessage(message=""),
        )
        return self._save(meal, items)

    def describe(self, transcript: str) -> Meal:
        """Screen 10 "À la voix": a meal told out loud, without a photo."""
        meal = Meal(
            id=f"m_{uuid.uuid4().hex[:10]}", status="draft", created_at=now(), eaten_at=None, is_meal=True,
            dish_name="Mon repas", dish_name_en="My meal", photo=None, items=[], totals=totals([]), mo=MoMessage(message=""),
        )
        self.meals[meal.id] = meal
        meal = self.apply_voice(meal.id, transcript)
        names = [i.name for i in meal.items]
        names_en = [i.name_en or i.name for i in meal.items]
        dish = names[0] if len(names) == 1 else (", ".join(names[:2]) if names else "Mon repas")
        dish_en = names_en[0] if len(names) == 1 else (", ".join(names_en[:2]) if names else "My meal")
        mo = _mo("Voilà ce que j'ai compris. Tu confirmes ?", "Here's what I understood. Do you confirm?") if names else meal.mo
        return self._save(meal, dish_name=dish, dish_name_en=dish_en, mo=mo)

    def set_grams(self, meal_id: str, item_id: str, grams: int) -> Meal:
        meal = self.get(meal_id)
        if not any(i.id == item_id for i in meal.items):
            raise MealNotFound(item_id)
        items = [with_grams(i, grams, user_set=True) if i.id == item_id else i for i in meal.items]
        return self._save(meal, items)

    def remove_item(self, meal_id: str, item_id: str) -> Meal:
        meal = self.get(meal_id)
        if not any(i.id == item_id for i in meal.items):
            raise MealNotFound(item_id)
        return self._save(meal, [i for i in meal.items if i.id != item_id])

    def apply_voice(self, meal_id: str, transcript: str) -> Meal:
        meal = self.get(meal_id)
        current = [{"item_id": i.id, "name": i.name, "grams": i.grams} for i in meal.items]
        edit = vision.read_voice(current, transcript)
        items = list(meal.items)
        next_id = max((int(i.id[1:]) for i in items), default=0) + 1
        for change in edit.changes if edit.understood else []:
            index = next((n for n, i in enumerate(items) if i.id == change.item_id), None)
            if change.action == "add" and change.new_item:
                items.append(build_item(change.new_item, f"i{next_id}", "voice", None))
                next_id += 1
            elif change.action == "set_grams" and index is not None and change.grams is not None:
                items[index] = with_grams(items[index], max(change.grams, 0), user_set=True)
            elif change.action == "remove" and index is not None:
                items.pop(index)
            elif change.action == "replace" and index is not None and change.new_item:
                old = items[index]
                tag = old.tag.model_copy(update={"label": change.new_item.tag_label,
                                                 "label_en": change.new_item.tag_label_en or None}) if old.tag else None
                items[index] = build_item(change.new_item, old.id, old.origin, tag)
        if edit.understood:
            mo = MoMessage(message=edit.reply, message_en=edit.reply_en or None)
        else:
            mo = _mo("Je n'ai pas bien compris. Tu peux redire ce que tu as ajouté ou changé ?",
                     "I didn't quite get that. Can you say again what you added or changed?")
        return self._save(meal, items, mo=mo, is_meal=meal.is_meal or bool(items))

    def confirm(self, meal_id: str, eaten_at: datetime | None) -> Meal:
        carbs = self.get(meal_id).totals.carbs_g
        meal = self._save(self.get(meal_id), status="confirmed", eaten_at=eaten_at or now(),
                          mo=_mo(f"C'est noté : {carbs_display(carbs)}.", f"Noted: {carbs_display(carbs, 'en')}."))
        self.log.parent.mkdir(parents=True, exist_ok=True)
        with self.lock, self.log.open("a", encoding="utf-8") as f:
            f.write(meal.model_dump_json() + "\n")
        return meal

    def events(self, since: datetime | None = None) -> list[MealEvent]:
        out = []
        for m in self.meals.values():
            if m.status != "confirmed" or m.eaten_at is None or (since and m.eaten_at < since):
                continue
            n = m.totals.nutrients
            out.append(MealEvent(meal_id=m.id, timestamp=m.eaten_at, carbs_g=m.totals.carbs_g,
                                 fiber_g=n.fiber_g, protein_g=n.protein_g, fat_g=n.fat_g))
        return sorted(out, key=lambda e: e.timestamp)


def debug_dump(meal: Meal) -> str:
    return json.dumps(meal.model_dump(mode="json"), ensure_ascii=False, indent=2)
