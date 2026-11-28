"""Data shapes: what Claude returns (Seen*, Voice*) and what the API sends to the app (Meal)."""
from datetime import datetime
from typing import Literal, Optional

from pydantic import BaseModel, Field

Confidence = Literal["haute", "moyenne", "faible"]


# ---------- What Claude returns (structured outputs: no numeric constraints here) ----------

class SeenItem(BaseModel):
    name: str
    name_en: str = Field("", description="Natural English name of the food (always fill it)")
    tag_label: str
    tag_label_en: str = Field("", description="English label (always fill it)")
    ciqual_query: str
    grams: int
    grams_low: int
    grams_high: int
    carbs_per_100g: float
    x: float
    y: float
    confidence: Confidence


class PhotoReading(BaseModel):
    is_meal: bool
    dish_name: str
    dish_name_en: str = Field("", description="English name of the meal (always fill it)")
    items: list[SeenItem]


class NewItem(BaseModel):
    name: str
    name_en: str = Field("", description="Natural English name of the food (always fill it)")
    tag_label: str
    tag_label_en: str = Field("", description="English label (always fill it)")
    ciqual_query: str
    grams: int
    grams_low: int
    grams_high: int
    carbs_per_100g: float
    confidence: Confidence


class VoiceChange(BaseModel):
    action: Literal["add", "set_grams", "remove", "replace"]
    item_id: Optional[str]
    grams: Optional[int]
    new_item: Optional[NewItem]


class VoiceEdit(BaseModel):
    understood: bool
    changes: list[VoiceChange]
    reply: str
    reply_en: str = Field("", description="The reply in natural English (always fill it)")


# ---------- What the API sends to the app ----------

class Tag(BaseModel):
    """Label pinned on the photo. x and y are percentages of the photo's width and height,
    measured from the top-left corner: place the pill with left: x%, top: y%."""
    label: str
    x: float
    y: float
    label_en: Optional[str] = None  # English label; None for meals saved before the app was bilingual


class Nutrients(BaseModel):
    carbs_g: Optional[float] = None
    sugars_g: Optional[float] = None
    fiber_g: Optional[float] = None
    protein_g: Optional[float] = None
    fat_g: Optional[float] = None
    kcal: Optional[float] = None


class Source(BaseModel):
    type: Literal["ciqual", "estimation"]
    label: str  # shown to the user: "Table CIQUAL 2020 (ANSES)" or "Estimation de Mo"
    ciqual_code: Optional[str] = None
    ciqual_name: Optional[str] = None


class GramsEditor(BaseModel):
    min: int = 0
    max: int
    step: int


class MealItem(BaseModel):
    id: str
    name: str  # French: the CIQUAL lookup uses it
    name_en: Optional[str] = None  # English display name; None for old meals: show `name`
    tag: Optional[Tag]  # None for items added by voice (nothing to point at on the photo)
    grams: int
    grams_range: tuple[int, int]
    grams_display: str  # "~ 220 g" while estimated, "220 g" once the person set it
    user_set: bool
    confidence: Confidence
    origin: Literal["photo", "voice"]
    per_100g: Nutrients
    nutrients: Nutrients  # for this portion
    source: Source
    editor: GramsEditor


class Totals(BaseModel):
    carbs_g: float
    carbs_range: tuple[float, float]
    carbs_display: str  # "≈ 63 g de glucides"
    nutrients: Nutrients


class MoMessage(BaseModel):
    message: str  # "Voilà ce que je vois. Tu confirmes ?", in the language of the request
    message_en: Optional[str] = None  # stored English version (the API sends `message` in the request's language)


class PhotoInfo(BaseModel):
    width: int
    height: int


class Meal(BaseModel):
    id: str
    status: Literal["draft", "confirmed"]
    created_at: datetime
    eaten_at: Optional[datetime]
    is_meal: bool
    dish_name: str
    dish_name_en: Optional[str] = None
    photo: Optional[PhotoInfo]
    items: list[MealItem]
    totals: Totals
    mo: MoMessage
    edit_hint: str = "Touche une quantité pour la modifier"  # "Tap a quantity to edit it" in English


class MealEvent(BaseModel):
    """A confirmed meal as the glucose forecast needs it."""
    meal_id: str
    timestamp: datetime
    carbs_g: float
    fiber_g: Optional[float]
    protein_g: Optional[float]
    fat_g: Optional[float]


class GramsUpdate(BaseModel):
    grams: int = Field(ge=0, le=3000)


class VoiceInput(BaseModel):
    transcript: str = Field(min_length=1, max_length=1000)


class ConfirmInput(BaseModel):
    eaten_at: Optional[datetime] = None
