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
        return PhotoReading(is_meal=True, dish_name="Penne bolognaise", items=[
            SeenItem(name="Penne cuites", tag_label="Penne", ciqual_query="Pâtes sèches, cuites", grams=217,
                     grams_low=180, grams_high=260, carbs_per_100g=30, x=50, y=45, confidence="moyenne"),
            SeenItem(name="Parmesan râpé", tag_label="Parmesan", ciqual_query="Parmesan", grams=9,
                     grams_low=5, grams_high=15, carbs_per_100g=0, x=51, y=47, confidence="faible"),
        ]), 800, 600

    def read_voice(items, transcript):
        return VoiceEdit(understood=True, reply="C'est noté.", changes=[VoiceChange(
            action="add", item_id=None, grams=None, new_item=NewItem(
                name="Jus d'orange", tag_label="Jus", ciqual_query="Jus d'orange, pur jus", grams=200,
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
