"""Offline tests: Claude is replaced by fixed readings. Run: python -m pytest meal/test_meal.py"""
import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from meal import nutrition, vision
from meal.models import NewItem, PhotoReading, SeenItem, VoiceChange, VoiceEdit


@pytest.fixture
def client(monkeypatch, tmp_path):
    monkeypatch.setenv("MEAL_LOG", str(tmp_path / "meals.jsonl"))

    def read_photo(raw):
        vision.prepare_image(raw)
        return PhotoReading(is_meal=True, dish_name="Penne bolognaise", dish_name_en="Penne bolognese", items=[
            SeenItem(name="Penne cuites", name_en="Cooked penne", tag_label="Penne", tag_label_en="Penne", ciqual_query="Pâtes sèches, cuites", grams=217,
                     grams_low=180, grams_high=260, carbs_per_100g=30, x=50, y=45, confidence="moyenne"),
            SeenItem(name="Parmesan râpé", name_en="Grated Parmesan", tag_label="Parmesan", tag_label_en="Parmesan", ciqual_query="Parmesan", grams=9,
                     grams_low=5, grams_high=15, carbs_per_100g=0, x=51, y=47, confidence="faible"),
        ]), 800, 600

    def read_voice(items, transcript):
        return VoiceEdit(understood=True, reply="C'est noté.", reply_en="Got it.", changes=[VoiceChange(
            action="add", item_id=None, grams=None, new_item=NewItem(
                name="Jus d'orange", name_en="Orange juice", tag_label="Jus", tag_label_en="Juice", ciqual_query="Jus d'orange, pur jus", grams=200,
                grams_low=180, grams_high=250, carbs_per_100g=9, confidence="haute"))])

    monkeypatch.setattr(vision, "read_photo", read_photo)
    monkeypatch.setattr(vision, "read_voice", read_voice)
    import importlib

    from meal import api, server, service
    importlib.reload(service), importlib.reload(api), importlib.reload(server)
    return TestClient(server.app)


def jpeg() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (800, 600), "orange").save(buf, "JPEG")
    return buf.getvalue()


def test_ciqual_lookup():
    assert nutrition.lookup("Penne cuites", 30).name.startswith("Pâtes sèches standard, cuites")
    assert nutrition.lookup("Lentilles, cuites", 13).name.startswith("Lentille")
    assert nutrition.lookup("Frites", 33) is None  # name too vague: keep the model's estimate


def test_photo_edit_voice_confirm(client):
    meal = client.post("/meals/analyze", files={"photo": ("p.jpg", jpeg(), "image/jpeg")}).json()
    penne, parmesan = meal["items"]
    assert penne["grams_display"] == "~ 220 g" and penne["source"]["type"] == "ciqual"
    assert abs(penne["tag"]["y"] - parmesan["tag"]["y"]) >= 9  # labels pushed apart
    assert "pas sûr pour parmesan" in meal["mo"]["message"]

    meal = client.patch(f"/meals/{meal['id']}/items/i1", json={"grams": 250}).json()
    assert meal["items"][0]["grams_display"] == "250 g" and meal["items"][0]["nutrients"]["carbs_g"] == 62.5

    meal = client.post(f"/meals/{meal['id']}/voice", json={"transcript": "et un jus d'orange"}).json()
    assert meal["items"][-1]["name"] == "Jus d'orange" and meal["items"][-1]["tag"] is None

    meal = client.post(f"/meals/{meal['id']}/confirm", json={}).json()
    assert meal["status"] == "confirmed"
    events = client.get("/meals/events").json()
    assert events[0]["carbs_g"] == meal["totals"]["carbs_g"]


def test_errors(client):
    assert client.get("/meals/nope").status_code == 404
    assert client.post("/meals/analyze", files={"photo": ("x.txt", b"hello", "text/plain")}).status_code == 415


EN = {"Accept-Language": "en"}


def test_english_flow(client):
    meal = client.post("/meals/analyze", files={"photo": ("p.jpg", jpeg(), "image/jpeg")}, headers=EN).json()
    penne, parmesan = meal["items"]
    assert meal["mo"]["message"] == "Here's what I see. I'm not sure about grated parmesan, do you confirm?"
    assert meal["edit_hint"] == "Tap a quantity to edit it"
    assert meal["totals"]["carbs_display"].endswith("g of carbs")
    assert penne["source"]["label"] == "CIQUAL 2020 table (ANSES)"
    # French names stay for matching, English ones come next to them
    assert (penne["name"], penne["name_en"], penne["tag"]["label_en"]) == ("Penne cuites", "Cooked penne", "Penne")
    assert meal["dish_name"] == "Penne bolognaise" and meal["dish_name_en"] == "Penne bolognese"

    meal = client.post(f"/meals/{meal['id']}/voice", json={"transcript": "and orange juice"}, headers=EN).json()
    assert meal["mo"]["message"] == "Got it." and meal["items"][-1]["name_en"] == "Orange juice"

    meal = client.post(f"/meals/{meal['id']}/confirm", json={}, headers=EN).json()
    assert meal["mo"]["message"].startswith("Noted: ≈ ") and "g of carbs" in meal["mo"]["message"]

    # the same meal, read back in French: texts in French, both names kept
    again = client.get(f"/meals/{meal['id']}").json()
    assert again["mo"]["message"].startswith("C'est noté : ≈ ") and again["edit_hint"].startswith("Touche")
    assert again["items"][-1]["name"] == "Jus d'orange" and again["items"][-1]["name_en"] == "Orange juice"


def test_english_errors(client):
    r = client.get("/meals/nope", headers=EN)
    assert r.status_code == 404 and r.json()["detail"] == "Not found: nope"
    assert client.get("/meals/nope").json()["detail"] == "Introuvable : nope"
    r = client.post("/meals/analyze", files={"photo": ("x.txt", b"hello", "text/plain")}, headers=EN)
    assert r.status_code == 415 and "could not be read" in r.json()["detail"]
