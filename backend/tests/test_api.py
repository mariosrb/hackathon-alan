import json
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from glyco.api import create_app
from glyco.service import GlycoService
from glyco.sources import LibreLinkUpSource
from glyco.storage import Storage
from tests.conftest import make_series


class FakeLLUClient:
    """Mimics pylibrelinkup.PyLibreLinkUp: 12 h of graph points + the current reading."""

    NOW = datetime.now(timezone.utc).replace(second=0, microsecond=0)  # fixed, like real timestamps

    def __init__(self, email, password, api_url):
        self.api_url = api_url

    def authenticate(self):
        pass

    def get_patients(self):
        return [SimpleNamespace(first_name="Ami", last_name="Libre", patient_id="p1")]

    def read(self, patient):
        now = self.NOW
        pts = [SimpleNamespace(factory_timestamp=now - timedelta(minutes=5 * i), value_in_mg_per_dl=120 + i % 7)
               for i in range(1, 144)]
        return SimpleNamespace(history=pts, current=SimpleNamespace(factory_timestamp=now, value_in_mg_per_dl=118))


@pytest.fixture
def client(settings, forecaster):
    service = GlycoService(settings, Storage(settings.db_path), forecaster)
    with TestClient(create_app(settings, service)) as c:
        yield c


def test_health_and_model_card(client):
    assert client.get("/health").json()["status"] == "ok"
    card = client.get("/model").json()
    assert card["horizons_min"] == [15, 30, 45, 60, 90, 120]


def test_replay_status_forecast_report(client):
    r = client.post("/demo/replay", json={"source": "hupa_t1d", "scenario": "hypo", "speed": 60})
    assert r.status_code == 200, r.text
    st = client.get("/users/demo/status").json()
    assert st["forecast"]["status"] == "ok"
    assert st["mo"]["message"]
    assert st["replay"]["speed"] == 60
    assert len(client.get("/users/demo/glucose?hours=6").json()["readings"]) > 60
    rep = client.get("/users/demo/report?days=1").json()
    assert rep["status"] == "ok" and rep["summary"]["gmi_pct"] > 5
    assert client.delete("/demo/replay/demo").json() == {"stopped": True}


def test_manual_user_readings_and_meal(client):
    assert client.post("/users", json={"id": "u1", "name": "Test", "diabetes_type": "T2D"}).status_code == 200
    s = make_series(start=(pd.Timestamp.now() - pd.Timedelta(hours=6)).floor("5min"), hours=6)
    body = {"readings": [{"timestamp": t.isoformat(), "glucose_mgdl": float(g)} for t, g in s.items()]}
    assert client.post("/users/u1/readings", json=body).json()["readings_added"] == len(s)
    fc = client.get("/users/u1/forecast").json()
    assert fc["status"] == "ok" and fc["inputs"]["meals_known"] is False
    out = client.post("/users/u1/meals", json={"carbs_g": 60, "description": "pâtes"}).json()
    assert out["forecast"]["inputs"]["meals_known"] is True
    assert len(client.get("/users/u1/meals").json()) == 1


def test_errors(client):
    assert client.get("/users/nobody/status").status_code == 404
    assert client.post("/sync").status_code == 400
    assert client.post("/users/x/meals", json={}).status_code in (404, 422)


def test_librelinkup_source_converts_utc_to_local(settings, forecaster, tmp_path):
    src = LibreLinkUpSource("a@b.c", "pw", "EU", tz="Europe/Paris", client_factory=FakeLLUClient)
    points = src.fetch()
    assert len(points) == 144
    newest = points[-1][0]
    expected = pd.Timestamp(FakeLLUClient.NOW.astimezone(src.tz).replace(tzinfo=None))
    assert newest == expected
    settings.llu_email, settings.llu_password = "a@b.c", "pw"
    service = GlycoService(settings, Storage(tmp_path / "llu.db"), forecaster, llu_source=src)
    res = service.sync_librelinkup()
    assert res["readings_added"] == 144
    assert service.forecast("me")["status"] == "ok"
    assert service.sync_librelinkup()["readings_added"] == 0  # idempotent
