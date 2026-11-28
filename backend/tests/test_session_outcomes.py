"""Sensor connection (/session/connect), meal outcomes (predicted vs real peak), storage migration."""
import sqlite3

import pandas as pd
from fastapi.testclient import TestClient

from glyco.api import create_app
from glyco.service import GlycoService, meal_slot
from glyco.sources import LibreLinkUpSource
from glyco.storage import Storage
from tests.conftest import make_series
from tests.test_api import FakeLLUClient


def test_connect_without_sensor_starts_a_demo(settings, forecaster):
    service = GlycoService(settings, Storage(settings.db_path), forecaster)
    with TestClient(create_app(settings, service)) as c:
        r = c.post("/session/connect", json={"sensor": "libre"})
        assert r.status_code == 200, r.text
        out = r.json()
        assert out["user_id"] == "demo" and out["mode"] == "demo" and out["source"] == "hupa_t1d"
        assert out["readings"] > 100 and out["hours_of_data"] >= 11
        assert out["status"]["forecast"]["status"] == "ok"
        assert c.get("/health").json()["replays"] == ["demo"]
        # Dexcom has no live connection: demo too (the friend's private data is absent in tests)
        assert c.post("/session/connect", json={"sensor": "dexcom"}).json()["mode"] == "demo"
        assert c.post("/session/connect", json={"mode": "live"}).status_code == 502  # no Libre configured


def test_connect_with_libre_reads_the_sensor(settings, forecaster, tmp_path):
    src = LibreLinkUpSource("a@b.c", "pw", "EU", tz="Europe/Paris", client_factory=FakeLLUClient)
    service = GlycoService(settings, Storage(tmp_path / "live.db"), forecaster, llu_source=src)
    with TestClient(create_app(settings, service)) as c:
        out = c.post("/session/connect", json={"sensor": "libre"}).json()
        assert out["user_id"] == "me" and out["mode"] == "live" and out["source"] == "librelinkup"
        assert out["readings"] == 144
        assert c.get("/health").json()["live_user_id"] == "me"


def test_meal_outcomes_predicted_and_real_peak(settings, forecaster):
    service = GlycoService(settings, Storage(settings.db_path), forecaster)
    with TestClient(create_app(settings, service)) as c:
        c.post("/users", json={"id": "u_out", "diabetes_type": "T2D"})
        now = service.now_for("u_out").floor("5min")
        # glucose flat, then a rise after a meal eaten 2.5 h ago, peaking at 210 one hour later
        idx = pd.date_range(now - pd.Timedelta("8h"), now, freq="5min")
        g = pd.Series(120.0, index=idx)
        meal_t = now - pd.Timedelta("150min")
        rise = (g.index > meal_t) & (g.index <= meal_t + pd.Timedelta("60min"))
        g[rise] = 120 + 90 * ((g.index[rise] - meal_t) / pd.Timedelta("60min"))
        g[g.index > meal_t + pd.Timedelta("60min")] = 180
        c.post("/users/u_out/readings", json={"readings": [{"timestamp": t.isoformat(), "glucose_mgdl": float(v)}
                                                            for t, v in g.items()]})
        c.post("/users/u_out/meals", json={"carbs_g": 70, "description": "pâtes", "timestamp": meal_t.isoformat()})
        fresh = c.post("/users/u_out/meals", json={"carbs_g": 40, "description": "goûter"}).json()

        meals = c.get("/users/u_out/meals").json()
        assert [m["description"] for m in meals] == ["pâtes", "goûter"]
        old, new = meals
        assert old["label"] == meal_slot(meal_t) and old["status"] == "ok"
        assert old["glucose_at_meal_mgdl"] == 120 and old["peak_mgdl"] == 210
        assert pd.Timestamp(old["peak_time"]) == meal_t + pd.Timedelta("60min")
        assert new["status"] == "en-cours"
        assert new["predicted_peak_mgdl"] == fresh["meal"]["predicted_peak_mgdl"]
        if new["predicted_peak_mgdl"] is not None:  # the forecast goes up after 40 g
            assert new["predicted_peak_mgdl"] > 180 and new["predicted_peak_time"] > new["ts"]


def test_old_database_gets_new_columns(tmp_path):
    path = tmp_path / "old.db"
    db = sqlite3.connect(path)
    db.execute("CREATE TABLE meals (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, ts TEXT, carbs REAL, "
               "insulin REAL, description TEXT, source TEXT, details TEXT)")
    db.execute("INSERT INTO meals (user_id, ts, carbs) VALUES ('u', '2026-11-28T12:00:00', 50)")
    db.commit()
    db.close()
    s = Storage(path)
    meals = s.get_meals("u")
    assert len(meals) == 1 and "predicted_peak_mgdl" in meals.columns
    s.set_meal_prediction(int(meals.id[0]), 190.0, pd.Timestamp("2026-11-28T13:00:00"))
    assert s.get_meal(int(meals.id[0]))["predicted_peak_mgdl"] == 190.0


def test_meal_slots():
    t = lambda h: pd.Timestamp(f"2026-11-28 {h:02d}:30")
    assert [meal_slot(t(h)) for h in (8, 12, 16, 20, 23)] == ["Petit-déj", "Déjeuner", "Goûter", "Dîner", "Collation"]
