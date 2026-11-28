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
