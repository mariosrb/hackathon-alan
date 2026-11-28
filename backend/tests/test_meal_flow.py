"""Meal photo (../meal) -> corrections -> confirmation for a user -> forecast.

Claude is replaced by fixed readings, as in meal/test_meal.py."""
import io
from datetime import timezone

import pandas as pd
import pytest
from fastapi.testclient import TestClient
from PIL import Image

import meal.api as meal_api
from glyco.api import create_app
from glyco.service import GlycoService
from glyco.storage import Storage
from meal import vision
from meal.models import NewItem, PhotoReading, SeenItem, VoiceChange, VoiceEdit
from meal.service import MealStore
from tests.conftest import make_series


def fake_read_photo(raw):
    vision.prepare_image(raw)
    return PhotoReading(is_meal=True, dish_name="Penne bolognaise", items=[
        SeenItem(name="Penne cuites", tag_label="Penne", ciqual_query="Pâtes sèches, cuites", grams=217,
                 grams_low=180, grams_high=260, carbs_per_100g=30, x=50, y=45, confidence="moyenne"),
        SeenItem(name="Parmesan râpé", tag_label="Parmesan", ciqual_query="Parmesan", grams=9,
                 grams_low=5, grams_high=15, carbs_per_100g=0, x=51, y=47, confidence="faible"),
    ]), 800, 600


def fake_read_voice(items, transcript):
    return VoiceEdit(understood=True, reply="C'est noté.", changes=[VoiceChange(
        action="add", item_id=None, grams=None, new_item=NewItem(
            name="Jus d'orange", tag_label="Jus", ciqual_query="Jus d'orange, pur jus", grams=200,
            grams_low=180, grams_high=250, carbs_per_100g=9, confidence="haute"))])


@pytest.fixture
def api(settings, forecaster, monkeypatch, tmp_path):
    monkeypatch.setattr(vision, "read_photo", fake_read_photo)
    monkeypatch.setattr(vision, "read_voice", fake_read_voice)
    monkeypatch.setattr(meal_api, "store", MealStore(log=tmp_path / "meals.jsonl"))
    service = GlycoService(settings, Storage(settings.db_path), forecaster)
    with TestClient(create_app(settings, service)) as c:
        c.service = service
        yield c


def jpeg() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (800, 600), "orange").save(buf, "JPEG")
    return buf.getvalue()


def user_with_readings(c, uid: str, diabetes_type: str = "T2D") -> str:
    assert c.post("/users", json={"id": uid, "name": "Test", "diabetes_type": diabetes_type}).status_code == 200
    now = c.service.now_for(uid)
    s = make_series(start=(now - pd.Timedelta(hours=6)).floor("5min"), hours=6, amp=5)
    body = {"readings": [{"timestamp": t.isoformat(), "glucose_mgdl": float(g)} for t, g in s.items()]}
    assert c.post(f"/users/{uid}/readings", json=body).status_code == 200
    return uid


def analyze(c) -> dict:
    r = c.post("/meals/analyze", files={"photo": ("plat.jpg", jpeg(), "image/jpeg")})
    assert r.status_code == 200, r.text
    return r.json()


def test_photo_edit_confirm_feeds_the_forecast(api):
    uid = user_with_readings(api, "u_meal")
    before = api.get(f"/users/{uid}/forecast").json()
    assert before["status"] == "ok" and before["inputs"]["meals_known"] is False

    meal = analyze(api)
    assert meal["status"] == "draft" and meal["items"][0]["grams_display"] == "~ 220 g"
    meal = api.patch(f"/meals/{meal['id']}/items/i1", json={"grams": 250}).json()
    carbs = meal["totals"]["carbs_g"]
    assert carbs == pytest.approx(62.5, abs=0.5)  # 250 g cooked pasta x 25 g / 100 g (CIQUAL), parmesan ~0

    t_before = api.service.now_for(uid).floor("s")
    r = api.post(f"/users/{uid}/meals/{meal['id']}/confirm", json={})
    t_after = api.service.now_for(uid)
    assert r.status_code == 200, r.text
    out = r.json()
    assert out["meal"]["id"] == meal["id"] and out["meal"]["status"] == "confirmed"
    assert out["meal"]["totals"]["carbs_g"] == carbs

    fc = out["forecast"]
    assert fc["status"] == "ok" and fc["inputs"]["meals_known"] is True
    assert fc["curve"][4]["median"] > before["curve"][4]["median"]  # 60 min: the meal pushes it up

    meals = api.get(f"/users/{uid}/meals").json()
    assert len(meals) == 1
    m = meals[0]
    assert m["carbs"] == pytest.approx(carbs) and m["insulin"] is None
    assert m["description"] == "Penne bolognaise" and m["source"] == "photo"
    assert m["details"]["id"] == meal["id"] and len(m["details"]["items"]) == 2
    stored = pd.Timestamp(m["ts"])
    assert t_before <= stored <= t_after
    # meal/ keeps the same instant, with its time zone
    assert pd.Timestamp(out["meal"]["eaten_at"]).tz_convert("Europe/Paris").tz_localize(None) == stored

    user = next(u for u in api.get("/users").json() if u["id"] == uid)
    assert user["logs_meals"] == 1

    again = api.post(f"/users/{uid}/meals/{meal['id']}/confirm", json={})
    assert again.status_code == 409
    assert len(api.get(f"/users/{uid}/meals").json()) == 1  # not counted twice


def test_eaten_at_with_offset_is_stored_in_local_time(api):
    uid = user_with_readings(api, "u_time", "T1D")
    local = (api.service.now_for(uid) - pd.Timedelta(hours=2)).floor("s")
    utc = api.service.to_aware(local).astimezone(timezone.utc).isoformat()  # "...+00:00"
    meal = analyze(api)
    r = api.post(f"/users/{uid}/meals/{meal['id']}/confirm", json={"eaten_at": utc, "insulin_u": 4})
    assert r.status_code == 200, r.text
    m = api.get(f"/users/{uid}/meals").json()[0]
    assert pd.Timestamp(m["ts"]) == local and m["insulin"] == 4

    naive = (local + pd.Timedelta(minutes=30)).isoformat()  # no offset: already local time
    meal2 = analyze(api)
    assert api.post(f"/users/{uid}/meals/{meal2['id']}/confirm", json={"eaten_at": naive}).status_code == 200
    assert pd.Timestamp(api.get(f"/users/{uid}/meals").json()[1]["ts"]) == pd.Timestamp(naive)


def test_voice_meal_is_logged_as_voice(api):
    uid = user_with_readings(api, "u_voice")
    meal = api.post("/meals/describe", json={"transcript": "un grand verre de jus d'orange"}).json()
    assert meal["photo"] is None
    assert api.post(f"/users/{uid}/meals/{meal['id']}/confirm").status_code == 200  # no body at all
    m = api.get(f"/users/{uid}/meals").json()[0]
    assert m["source"] == "voice" and m["carbs"] == pytest.approx(meal["totals"]["carbs_g"])


def test_replay_uses_the_simulated_clock(api):
    api.post("/demo/replay", json={"user_id": "demo", "source": "hupa_t1d", "scenario": "hypo", "speed": 60})
    meal = analyze(api)
    t_before = api.service.now_for("demo").floor("s")
    assert api.post(f"/users/demo/meals/{meal['id']}/confirm", json={}).status_code == 200
    t_after = api.service.now_for("demo")
    photo = [m for m in api.get("/users/demo/meals").json() if m["source"] == "photo"]
    assert len(photo) == 1 and t_before <= pd.Timestamp(photo[0]["ts"]) <= t_after


def test_errors_and_single_photo_flow(api):
    uid = user_with_readings(api, "u_err")
    meal = analyze(api)
    assert api.post(f"/users/{uid}/meals/m_nope/confirm", json={}).status_code == 404
    assert api.post(f"/users/nobody/meals/{meal['id']}/confirm", json={}).status_code == 404
    assert api.get(f"/meals/{meal['id']}").json()["status"] == "draft"  # unknown user: nothing confirmed
    assert api.post(f"/users/{uid}/meals/{meal['id']}/confirm", json={"insulin_u": -1}).status_code == 422

    paths = api.get("/openapi.json").json()["paths"]
    assert "/users/{user_id}/meals/{meal_id}/confirm" in paths
    assert "/meals/{meal_id}/confirm" not in paths  # meal/'s own confirm is not exposed
    assert "/users/{user_id}/meals/photo" not in paths  # only one photo flow
    for route in ("/meals/analyze", "/meals/describe", "/meals/{meal_id}", "/meals/{meal_id}/items/{item_id}",
                  "/meals/{meal_id}/voice"):
        assert route in paths
    assert api.post(f"/meals/{meal['id']}/confirm", json={}).status_code in (404, 405)
