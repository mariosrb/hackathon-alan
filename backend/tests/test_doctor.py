"""Talking to Alan's doctors: consent, frozen share, messages, doctor's page."""
import pandas as pd
import pytest
from fastapi.testclient import TestClient

from glyco.api import create_app
from glyco.service import GlycoService
from glyco.storage import Storage
from tests.conftest import make_series


@pytest.fixture
def client(settings, forecaster):
    service = GlycoService(settings, Storage(settings.db_path), forecaster)
    with TestClient(create_app(settings, service)) as c:
        c.post("/users", json={"id": "u1", "name": "Léa", "diabetes_type": "T1D"})
        s = make_series(start=(pd.Timestamp.now() - pd.Timedelta(days=2)).floor("5min"), hours=48)
        c.post("/users/u1/readings", json={"readings": [{"timestamp": t.isoformat(), "glucose_mgdl": float(g)}
                                                        for t, g in s.items()]})
        when = (s.index[-1] - pd.Timedelta(hours=4)).isoformat()
        assert c.post("/users/u1/meals", json={"carbs_g": 60, "description": "pâtes", "timestamp": when}).status_code == 200
        yield c


def test_preview_before_sharing(client):
    r = client.get("/users/u1/doctor").json()
    assert r["share"] is None and r["messages"] == []
    assert len(r["preview"]["what"]) == 4
    assert r["preview"]["summary"]["in_range_pct"] is not None


def test_share_needs_consent(client):
    assert client.post("/users/u1/doctor/share", json={"consent": False}).status_code == 400
    assert client.post("/users/u1/doctor/messages", json={"text": "bonjour"}).status_code == 409


def test_share_then_message(client):
    r = client.post("/users/u1/doctor/share", json={"consent": True, "days": 14})
    assert r.status_code == 200, r.text
    share = r.json()
    assert share["summary"]["meals"] == 1
    assert [m["sender"] for m in share["messages"]] == ["doctor"]  # welcome

    msgs = client.post("/users/u1/doctor/messages", json={"text": "Je monte beaucoup le matin"}).json()["messages"]
    assert [m["sender"] for m in msgs] == ["doctor", "me", "doctor"]  # acknowledgement once
    msgs = client.post("/users/u1/doctor/messages", json={"text": "Merci"}).json()["messages"]
    assert [m["sender"] for m in msgs][-1] == "me"

    frozen = client.get(f"/doctor/shares/{share['share_id']}").json()
    assert frozen["report"]["user"]["name"] == "Léa" and frozen["meals"][0]["carbs"] == 60
    page = client.get(f"/doctor/shares/{share['share_id']}/view")
    assert page.status_code == 200 and "Temps dans la cible" in page.text and "pâtes" in page.text
    assert client.get("/doctor/shares/nope").status_code == 404
    assert client.get("/users/u1/doctor").json()["share"]["share_id"] == share["share_id"]


def test_unknown_user(client):
    assert client.get("/users/nobody/doctor").status_code == 404
