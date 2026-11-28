"""Mo's story of the day: rule-based cards at once, Claude's cards once written, cached until the day changes."""
import time

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from glyco import llm, story
from glyco.api import create_app
from glyco.service import GlycoService
from glyco.storage import Storage
from tests.conftest import make_series


@pytest.fixture
def client(settings, forecaster):
    service = GlycoService(settings, Storage(settings.db_path), forecaster)
    with TestClient(create_app(settings, service)) as c:
        c.post("/users", json={"id": "u1", "name": "Léa", "diabetes_type": "T1D"})
        end = pd.Timestamp.now().floor("5min")
        s = make_series(start=end - pd.Timedelta(hours=8), hours=8)
        c.post("/users/u1/readings", json={"readings": [{"timestamp": t.isoformat(), "glucose_mgdl": float(g)}
                                                        for t, g in s.items()]})
        yield c


def wait_ready(c, tries=50):
    for _ in range(tries):
        r = c.get("/users/u1/story").json()
        if not r["pending"]:
            return r
        time.sleep(0.05)
    raise AssertionError("story never ready")


def test_claude_cards_then_cache(client, monkeypatch):
    calls = []

    def fake_ask(system, user, schema, effort="low"):
        calls.append(user)
        assert "Données de la journée" in user and "glucose_now" in user
        return schema(cards=[story.StoryCard(emoji="🍝", title="Ton déjeuner", text="Ça monte puis ça redescend.", topic="glucides"),
                             story.StoryCard(emoji="🔭", title="La suite", text="Tranquille.")])

    monkeypatch.setattr(llm, "ask", fake_ask)
    first = client.get("/users/u1/story").json()
    assert first["pending"] and first["source"] == "regles" and first["cards"]  # served at once
    ready = wait_ready(client)
    assert ready["source"] == "claude" and ready["cards"][0]["title"] == "Ton déjeuner"
    assert ready["cards"][0]["topic"] == "glucides"
    client.get("/users/u1/story")
    assert len(calls) == 1  # cached: nothing changed


def test_falls_back_when_claude_is_unavailable(client, monkeypatch):
    def boom(*a, **k):
        raise llm.LLMUnavailable("offline")

    monkeypatch.setattr(llm, "ask", boom)
    client.get("/users/u1/story")
    ready = wait_ready(client)
    assert ready["source"] == "regles" and 1 <= len(ready["cards"]) <= 3
    assert all(c["title"] and c["text"] for c in ready["cards"])


def test_fallback_never_guilts():
    facts = {"day": {"readings": 50, "in_range_pct": 40, "low_moments": ["15h20"]}, "meals_today": [
        {"at": "13h", "slot": "Déjeuner", "what": "Pizza", "carbs_g": 90, "glucose_before": 110, "peak": 240,
         "peak_at": "14h30", "still_digesting": False}], "glucose_now": 200, "forecast_60min": {"median": 170}}
    text = " ".join(c["text"] for c in story.fallback_cards(facts)).lower()
    assert "pizza" in text and "15h20" in text
    assert not any(w in text for w in ("mauvais", "aurais dû", "interdit"))


def test_unknown_user(client):
    assert client.get("/users/nobody/story").status_code == 404
