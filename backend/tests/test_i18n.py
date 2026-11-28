"""French by default, English with `Accept-Language: en`: live texts, stored notifications, errors, doctor, story, chat."""
import time
from types import SimpleNamespace

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from glyco import llm, story
from glyco.api import create_app
from glyco.chat import TOOLS_EN, MoChat
from glyco.i18n import parse
from glyco.service import GlycoService
from glyco.storage import Storage
from tests.conftest import make_series

EN = {"Accept-Language": "en"}
TRENDS_EN = {"falling fast", "falling", "steady", "rising", "rising fast"}
TRENDS_FR = {"en baisse rapide", "en baisse", "stable", "en hausse", "en hausse rapide"}


def push(c, user_id, s):
    return c.post(f"/users/{user_id}/readings", json={"readings": [{"timestamp": t.isoformat(), "glucose_mgdl": float(g)}
                                                                   for t, g in s.items()]})


@pytest.fixture
def setup(settings, forecaster):
    service = GlycoService(settings, Storage(settings.db_path), forecaster)
    app = create_app(settings, service)
    with TestClient(app) as c:
        c.post("/users", json={"id": "u1", "name": "Léa", "diabetes_type": "T1D"})
        end = pd.Timestamp.now().floor("5min")
        push(c, "u1", make_series(start=end - pd.Timedelta(hours=6), hours=6, amp=0))  # calm, about 130
        yield c, app, service


def test_parse_header():
    assert [parse(h) for h in ("en", "en-GB,en;q=0.9", "EN-us", "fr", "fr-FR,en;q=0.5", "", None, "de")] == \
        ["en", "en", "en", "fr", "fr", "fr", "fr", "fr"]


def test_status_mo_and_trend(setup):
    c, _, _ = setup
    en, fr = c.get("/users/u1/status", headers=EN).json(), c.get("/users/u1/status").json()
    assert en["mo"]["title"] == "Everything is under control" and en["mo"]["message"].startswith("All good")
    assert en["forecast"]["trend"]["label"] in TRENDS_EN
    assert fr["mo"]["title"] == "Tout est sous contrôle" and fr["mo"]["message"].startswith("Tout va bien")
    assert fr["forecast"]["trend"]["label"] in TRENDS_FR
    assert c.get("/users/u1/status", headers={"Accept-Language": "fr-FR"}).json()["mo"] == fr["mo"]


def test_meal_slot_label(setup):
    c, _, _ = setup
    now = pd.Timestamp.now()
    lunch = now.normalize() + pd.Timedelta(hours=12, minutes=30)
    if lunch > now:
        lunch -= pd.Timedelta(days=1)
    assert c.post("/users/u1/meals", json={"carbs_g": 60, "description": "pâtes", "timestamp": lunch.isoformat()}).status_code == 200
    assert [m["label"] for m in c.get("/users/u1/meals", headers=EN).json()] == ["Lunch"]
    assert [m["label"] for m in c.get("/users/u1/meals").json()] == ["Déjeuner"]


def test_error_details(setup):
    c, _, _ = setup
    assert c.get("/users/nobody/status", headers=EN).json()["detail"] == "Unknown user: nobody"
    assert c.get("/users/nobody/status").json()["detail"] == "Utilisateur inconnu : nobody"
    r = c.post("/users/u1/doctor/share", json={"consent": False}, headers=EN)
    assert r.status_code == 400 and r.json()["detail"] == "We need your OK before sharing your data with the medical team."
    r = c.post("/users/u1/doctor/share", json={"consent": False})
    assert r.status_code == 400 and r.json()["detail"].startswith("Il faut ton accord")
    assert c.get("/doctor/shares/nope", headers=EN).json()["detail"] == "Share not found."
    assert c.get("/doctor/shares/nope").json()["detail"] == "Partage introuvable."


def test_doctor_share_and_page(setup):
    c, _, _ = setup
    share = c.post("/users/u1/doctor/share", json={"consent": True}, headers=EN).json()
    assert share["team"]["name"] == "Alan medical team"
    assert share["messages"][0]["text"].startswith("Hello! We’ve received your data from the last 14 days")
    msgs = c.post("/users/u1/doctor/messages", json={"text": "Hi"}, headers=EN).json()["messages"]
    assert [m["sender"] for m in msgs] == ["doctor", "me", "doctor"] and "call 15 (SAMU) or 112" in msgs[-1]["text"]
    # the same thread read in French: the medical team's messages were stored in both languages
    fr = c.get("/users/u1/doctor").json()
    assert fr["messages"][0]["text"].startswith("Bonjour ! Nous avons bien reçu tes données des 14 derniers jours")
    assert fr["messages"][1]["text"] == "Hi" and fr["messages"][2]["text"].startswith("Merci, c’est noté.")
    assert fr["preview"]["what"][0].startswith("Ta courbe") and fr["preview"]["team"]["name"] == "Équipe médicale Alan"
    assert set(fr["messages"][0]) == {"ts", "sender", "text", "share_id"}
    page = c.get(f"/doctor/shares/{share['share_id']}/view", headers=EN).text
    assert '<html lang="en">' in page and "Time in range 70-180" in page and "Temps dans la cible" not in page
    page = c.get(f"/doctor/shares/{share['share_id']}/view").text
    assert '<html lang="fr">' in page and "Temps dans la cible 70-180" in page


def test_stored_notifications_in_both_languages(setup):
    c, _, _ = setup
    end = pd.Timestamp.now().floor("5min")
    s = make_series(start=end - pd.Timedelta(hours=6), hours=6, amp=0, seed=1)
    s.iloc[-3:] = 50.0
    c.post("/users", json={"id": "u2", "name": "Sam", "diabetes_type": "T1D"})
    push(c, "u2", s)  # stored by the service with no language: French title + payload["en"]
    en, fr = c.get("/users/u2/events", headers=EN).json(), c.get("/users/u2/events").json()
    assert en[0]["kind"] == fr[0]["kind"] == "very_low"
    assert en[0]["title"] == "Very low glucose" and "Take 15 g of fast-acting sugar" in en[0]["message"]
    assert fr[0]["title"] == "Glycémie très basse" and "Prends tout de suite 15 g" in fr[0]["message"]
    assert "en" not in en[0]["payload"] and "en" not in fr[0]["payload"] and fr[0]["payload"]["glucose"] == 50
    st = c.get("/users/u2/status", headers=EN).json()
    assert st["notifications_24h"][0]["title"] == "Very low glucose"
    assert st["mo"]["title"] == "Very low glucose" and st["active_signals"][0]["title"] == "Very low glucose"
    assert c.get("/users/u2/status").json()["active_signals"][0]["title"] == "Glycémie très basse"


def test_story_per_language(setup, monkeypatch):
    c, _, _ = setup
    calls = []

    def fake_ask(system, user, schema, effort="low"):
        english = schema is story.StoryEn
        calls.append("en" if english else "fr")
        assert (system is story.SYSTEM_EN) == english and user.startswith("Today's data" if english else "Données")
        card = story.StoryCardEn if english else story.StoryCard
        return schema(cards=[card(emoji="🍝", title="Your lunch" if english else "Ton déjeuner", text="Up, then down.")])

    monkeypatch.setattr(llm, "ask", fake_ask)
    first = c.get("/users/u1/story", headers=EN).json()
    assert first["pending"] and first["source"] == "regles"
    assert {card["title"] for card in first["cards"]} <= {"Your day is starting", "Your meal", "Your little dip", "A calm day",
                                                          "What's next", "I'm watching your curve"}

    def ready(headers):
        for _ in range(50):
            r = c.get("/users/u1/story", headers=headers).json()
            if not r["pending"]:
                return r
            time.sleep(0.05)
        raise AssertionError("story never ready")

    assert ready(EN)["cards"][0]["title"] == "Your lunch"
    assert ready({})["cards"][0]["title"] == "Ton déjeuner"  # its own cache entry
    assert sorted(calls) == ["en", "fr"]


class FakeClaude:
    def __init__(self, responses):
        self.responses, self.requests = list(responses), []
        self.messages = SimpleNamespace(create=self._create)

    def _create(self, **kwargs):
        self.requests.append({**kwargs, "messages": list(kwargs["messages"])})
        return SimpleNamespace(content=[SimpleNamespace(type="text", text=self.responses.pop(0))], stop_reason="end_turn")


def test_chat_in_english(setup):
    c, app, service = setup
    fake = FakeClaude(["You're steady 👌\n\nPlanning to eat soon?"])
    app.state.chat = MoChat(service, client=fake)
    r = c.post("/users/u1/chat", json={"messages": [{"from": "me", "text": "how am I?"}], "first_name": "Lea"}, headers=EN)
    assert r.status_code == 200 and r.json()["bubbles"] == ["You're steady 👌", "Planning to eat soon?"]
    req = fake.requests[0]
    assert req["system"][0]["text"].startswith("You are Mo") and req["tools"] is TOOLS_EN
    state = req["messages"][-1]["content"][0]["text"]
    assert state.startswith("<current_state>") and '"first_name": "Lea"' in state
    r = c.post("/users/u1/chat", json={"messages": [{"from": "mo", "text": "hey"}]}, headers=EN)
    assert r.status_code == 422 and r.json()["detail"] == "The last message must come from the person."
