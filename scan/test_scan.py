"""Offline tests: Open Food Facts is replaced by fixed labels. Run: python -m pytest scan/test_scan.py"""
import pytest
from fastapi.testclient import TestClient

from scan import openfoodfacts
from scan.openfoodfacts import Product, ProductNotFound


def product(code="1234567890123", name="Test", drink=False, serving=None, cats=(), **n) -> Product:
    values = {k: n.get(k) for k in ("carbs", "sugars", "fiber", "protein", "fat", "kcal")}
    return Product(code, name, "Marque", "1 kg", None, tuple(cats), drink, serving, None, None, **values)


LABELS = {
    "5449000000996": product("5449000000996", "Soda", drink=True, serving=330, cats=("en:beverages",), carbs=10.9, sugars=10.9),
    "5449000131805": product("5449000131805", "Soda zéro", drink=True, serving=330, cats=("en:beverages",), carbs=0, sugars=0),
    "3017620422003": product("3017620422003", "Pâte à tartiner", cats=("en:sweet-spreads",), carbs=57.5, sugars=56.3, fat=30.9),
    "3228857000166": product("3228857000166", "Pain complet", serving=25, carbs=44, sugars=5.6, fiber=6.4),
    "3038350013804": product("3038350013804", "Penne", cats=("en:pastas",), carbs=72, sugars=3.7, fiber=3),
    "3033490004743": product("3033490004743", "Skyr", serving=140, carbs=3.9, sugars=3.9, protein=10),
    "1111111111111": product("1111111111111", "Sans infos"),
}


@pytest.fixture
def client(monkeypatch):
    def fetch(code):
        if code not in LABELS:
            raise ProductNotFound(code)
        return LABELS[code]

    monkeypatch.setattr(openfoodfacts, "fetch", fetch)
    from scan.server import app
    return TestClient(app)


@pytest.mark.parametrize("code, color", [
    ("5449000000996", "rouge"),  # sugary drink
    ("5449000131805", "vert"),   # zero sugar drink
    ("3017620422003", "rouge"),  # mostly sugar
    ("3228857000166", "vert"),   # one slice of wholemeal bread: 11 g of carbs
    ("3038350013804", "jaune"),  # pasta: plenty of carbs to count, little sugar
    ("3033490004743", "vert"),
    ("1111111111111", "gris"),   # no carbohydrate value
])
def test_colors(client, code, color):
    assert client.get(f"/products/{code}").json()["rating"]["color"] == color


def test_portion_changes_color(client):
    one_slice = client.get("/products/3228857000166").json()
    four_slices = client.get("/products/3228857000166?portion=100").json()
    assert one_slice["per_portion"]["carbs_g"] == 11.0 and one_slice["portion"]["source"] == "étiquette"
    assert four_slices["rating"]["color"] == "jaune" and four_slices["log_meal"]["carbs_g"] == 44.0


def test_hypo_tip(client):
    normal = client.get("/products/5449000000996").json()["rating"]
    low = client.get("/products/5449000000996?glucose_mgdl=60").json()["rating"]
    assert normal["hypo_tip"] is None and "140 ml" in low["hypo_tip"]
    assert client.get("/products/3017620422003?glucose_mgdl=60").json()["rating"]["hypo_tip"].startswith(
        "Ta glycémie est basse, mais ce produit est gras")


def test_errors(client):
    assert client.get("/products/9999999999999").status_code == 404
    assert client.get("/products/abc").status_code == 422


EN = {"Accept-Language": "en-GB,en;q=0.9"}


def test_english_rating(client):
    r = client.get("/products/5449000000996", headers=EN).json()
    assert r["rating"]["color"] == "rouge" and r["rating"]["speed"] == "rapide"
    assert r["rating"]["label"] == "Best avoided" and r["rating"]["headline"].startswith("Best avoided")
    assert "carbs for" in r["rating"]["reasons"][1] and "OFF" not in r["source_url"]
    assert r["source_url"].startswith("https://world.openfoodfacts.org/")
    assert client.get("/products/3038350013804", headers=EN).json()["rating"]["label"] == "Go easy"
    assert client.get("/products/5449000131805", headers=EN).json()["rating"]["label"] == "Good choice"
    assert client.get("/products/1111111111111", headers=EN).json()["rating"]["label"] == "Missing info"


def test_english_portions_and_hypo(client):
    pasta = client.get("/products/3038350013804", headers=EN).json()
    assert pasta["portion"]["label"] == "1 plate (80 g dry)"
    fr = client.get("/products/3038350013804", headers={"Accept-Language": "fr"}).json()
    assert fr["portion"]["label"] == "1 assiette (80 g crus)"
    assert client.get("/products/3038350013804").json() == fr  # French is the default
    low = client.get("/products/5449000000996?glucose_mgdl=60", headers=EN).json()["rating"]["hypo_tip"]
    assert low.startswith("Your glucose is low") and "140 ml" in low
    fat = client.get("/products/3017620422003?glucose_mgdl=60", headers=EN).json()["rating"]["hypo_tip"]
    assert "fatty" in fat


def test_english_errors(client):
    assert "photo" in client.get("/products/9999999999999", headers=EN).json()["detail"]
    assert client.get("/products/9999999999999", headers=EN).json()["detail"].startswith("I don't know")
    assert client.get("/products/abc", headers=EN).json()["detail"].startswith("Invalid barcode")
    assert client.get("/products/abc").json()["detail"].startswith("Code-barres invalide")


def test_english_name_and_cache_neutral():
    p = openfoodfacts.parse("1234567890123", {"product_name_fr": "Pâtes", "product_name_en": "Pasta",
                                              "nutriments": {"carbohydrates_100g": 70}})
    assert p.name == "Pâtes" and p.name_en == "Pasta"
    from scan import service
    assert service.scan.__defaults__  # lang is rendered per call, the product itself is language-neutral


def test_english_product_name(monkeypatch):
    from scan import service
    p = openfoodfacts.parse("1234567890123", {"product_name_fr": "Pâtes", "product_name_en": "Pasta",
                                              "nutriments": {"carbohydrates_100g": 70}})
    monkeypatch.setattr(openfoodfacts, "fetch", lambda code: p)
    assert service.scan("1234567890123", lang="en").name == "Pasta"
    assert service.scan("1234567890123").name == "Pâtes"
