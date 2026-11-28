"""What the API sends to the app for a scanned product."""
from typing import Literal, Optional

from pydantic import BaseModel

Color = Literal["vert", "jaune", "rouge", "gris"]


class Nutrients(BaseModel):
    carbs_g: Optional[float] = None
    sugars_g: Optional[float] = None
    fiber_g: Optional[float] = None
    protein_g: Optional[float] = None
    fat_g: Optional[float] = None
    kcal: Optional[float] = None


class Portion(BaseModel):
    amount: float  # grams, or ml for a drink
    unit: Literal["g", "ml"]
    label: str  # "1 portion (330 ml)", "100 g"
    source: Literal["étiquette", "portion type", "choisie"]


class PortionOption(BaseModel):
    amount: float
    label: str


class MealPayload(BaseModel):
    """Body for POST /users/{id}/meals, to log the product as eaten."""
    carbs_g: float
    description: str


class Rating(BaseModel):
    color: Color
    label: str  # "Bon choix", "À modérer", "À éviter", "Infos manquantes"
    headline: str  # Mo's sentence
    reasons: list[str]  # 1 to 3 short reasons, shown under the colour
    speed: Optional[Literal["rapide", "modérée", "lente"]]  # how fast it raises glucose
    hypo_tip: Optional[str] = None  # only when the person is low and the product can treat it


class ScannedProduct(BaseModel):
    barcode: str
    name: str
    brand: Optional[str]
    quantity: Optional[str]  # package size, "330 ml"
    image_url: Optional[str]
    nutriscore: Optional[str]
    rating: Rating
    portion: Portion
    portion_options: list[PortionOption]
    per_portion: Nutrients
    per_100: Nutrients  # per 100 g, or 100 ml for a drink
    log_meal: Optional[MealPayload]
    source: str = "Open Food Facts"
    source_url: str
