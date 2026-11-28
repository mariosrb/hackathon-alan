"""SQLite storage. Times are stored as LOCAL wall-clock ISO strings ("2026-11-28T13:05:00")
in the configured time zone, which is what the models use."""
from __future__ import annotations

import json
import sqlite3
import threading
from datetime import datetime
from pathlib import Path

import pandas as pd

from .i18n import lang

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, name TEXT, diabetes_type TEXT, source TEXT,
    logs_meals INTEGER DEFAULT 0, created_at TEXT
);
CREATE TABLE IF NOT EXISTS readings (
    user_id TEXT, ts TEXT, glucose REAL, source TEXT, PRIMARY KEY (user_id, ts)
);
CREATE TABLE IF NOT EXISTS meals (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, ts TEXT, carbs REAL, insulin REAL,
    description TEXT, source TEXT, details TEXT
);
CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, ts TEXT, kind TEXT, severity TEXT,
    title TEXT, message TEXT, payload TEXT
);
CREATE TABLE IF NOT EXISTS sync_status (
    user_id TEXT PRIMARY KEY, last_attempt TEXT, last_success TEXT, last_error TEXT, readings_added INTEGER
);
CREATE INDEX IF NOT EXISTS idx_events_user_ts ON events (user_id, ts);
CREATE INDEX IF NOT EXISTS idx_meals_user_ts ON meals (user_id, ts);
"""

# Columns added after the first version: created on existing databases at startup.
MIGRATIONS = {
    "meals": {"predicted_peak_mgdl": "REAL", "predicted_peak_time": "TEXT"},
}


def iso(ts) -> str:
    return pd.Timestamp(ts).strftime("%Y-%m-%dT%H:%M:%S")


class Storage:
    def __init__(self, path: Path | str):
        self.path = str(path)
        if self.path != ":memory:":
            Path(self.path).parent.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._db = sqlite3.connect(self.path, check_same_thread=False)
        self._db.row_factory = sqlite3.Row
        with self._lock:
            self._db.executescript(SCHEMA)
            for table, columns in MIGRATIONS.items():
                existing = {r["name"] for r in self._db.execute(f"PRAGMA table_info({table})")}
                for name, sql_type in columns.items():
                    if name not in existing:
                        self._db.execute(f"ALTER TABLE {table} ADD COLUMN {name} {sql_type}")
            self._db.commit()

    def _exec(self, sql: str, params=(), many: bool = False):
        with self._lock:
            cur = self._db.executemany(sql, params) if many else self._db.execute(sql, params)
            self._db.commit()
            return cur

    def _query(self, sql: str, params=()) -> list[sqlite3.Row]:
        with self._lock:
            return self._db.execute(sql, params).fetchall()

    # users
    def upsert_user(self, user_id: str, name: str, diabetes_type: str, source: str, logs_meals: bool | None = None) -> dict:
        existing = self.get_user(user_id)
        lm = int(logs_meals) if logs_meals is not None else (existing or {}).get("logs_meals", 0)
        self._exec(
            "INSERT INTO users (id, name, diabetes_type, source, logs_meals, created_at) VALUES (?,?,?,?,?,?) "
            "ON CONFLICT(id) DO UPDATE SET name=excluded.name, diabetes_type=excluded.diabetes_type, "
            "source=excluded.source, logs_meals=excluded.logs_meals",
            (user_id, name, diabetes_type, source, lm, iso(datetime.now())),
        )
        return self.get_user(user_id)

    def get_user(self, user_id: str) -> dict | None:
        rows = self._query("SELECT * FROM users WHERE id = ?", (user_id,))
        return dict(rows[0]) if rows else None

    def list_users(self) -> list[dict]:
        return [dict(r) for r in self._query("SELECT * FROM users ORDER BY created_at")]

    def set_logs_meals(self, user_id: str) -> None:
        self._exec("UPDATE users SET logs_meals = 1 WHERE id = ?", (user_id,))

    def clear_user_data(self, user_id: str) -> None:
        for table in ("readings", "meals", "events", "sync_status"):
            self._exec(f"DELETE FROM {table} WHERE user_id = ?", (user_id,))

    # readings
    def add_readings(self, user_id: str, readings: list[tuple], source: str) -> int:
        """readings: [(local timestamp, mg/dL), ...]. Existing timestamps are kept. Returns rows added."""
        rows = [(user_id, iso(t), float(g), source) for t, g in readings if g is not None]
        before = self._query("SELECT COUNT(*) AS n FROM readings WHERE user_id = ?", (user_id,))[0]["n"]
        self._exec("INSERT OR IGNORE INTO readings (user_id, ts, glucose, source) VALUES (?,?,?,?)", rows, many=True)
        after = self._query("SELECT COUNT(*) AS n FROM readings WHERE user_id = ?", (user_id,))[0]["n"]
        return after - before

    def get_readings(self, user_id: str, since=None, until=None) -> pd.Series:
        sql, params = "SELECT ts, glucose FROM readings WHERE user_id = ?", [user_id]
        if since is not None:
            sql, params = sql + " AND ts >= ?", params + [iso(since)]
        if until is not None:
            sql, params = sql + " AND ts <= ?", params + [iso(until)]
        rows = self._query(sql + " ORDER BY ts", params)
        if not rows:
            return pd.Series(dtype=float, index=pd.DatetimeIndex([], name="timestamp"), name="glucose")
        return pd.Series([r["glucose"] for r in rows], index=pd.DatetimeIndex([r["ts"] for r in rows], name="timestamp"),
                         name="glucose")

    def last_reading_time(self, user_id: str) -> pd.Timestamp | None:
        rows = self._query("SELECT MAX(ts) AS ts FROM readings WHERE user_id = ?", (user_id,))
        return pd.Timestamp(rows[0]["ts"]) if rows and rows[0]["ts"] else None

    # meals
    def add_meal(self, user_id: str, ts, carbs: float | None, insulin: float | None, description: str | None,
                 source: str, details: dict | None = None) -> dict:
        cur = self._exec(
            "INSERT INTO meals (user_id, ts, carbs, insulin, description, source, details) VALUES (?,?,?,?,?,?,?)",
            (user_id, iso(ts), carbs, insulin, description, source, json.dumps(details) if details else None),
        )
        return self.get_meal(cur.lastrowid)

    def set_meal_prediction(self, meal_id: int, peak_mgdl: float | None, peak_time) -> None:
        self._exec("UPDATE meals SET predicted_peak_mgdl = ?, predicted_peak_time = ? WHERE id = ?",
                   (peak_mgdl, iso(peak_time) if peak_time is not None else None, meal_id))

    def get_meal(self, meal_id: int) -> dict:
        r = dict(self._query("SELECT * FROM meals WHERE id = ?", (meal_id,))[0])
        r["details"] = json.loads(r["details"]) if r["details"] else None
        return r

    def get_meals(self, user_id: str, since=None, until=None) -> pd.DataFrame:
        sql, params = "SELECT * FROM meals WHERE user_id = ?", [user_id]
        if since is not None:
            sql, params = sql + " AND ts >= ?", params + [iso(since)]
        if until is not None:
            sql, params = sql + " AND ts <= ?", params + [iso(until)]
        rows = [dict(r) for r in self._query(sql + " ORDER BY ts", params)]
        df = pd.DataFrame(rows, columns=["id", "user_id", "ts", "carbs", "insulin", "description", "source", "details",
                                         "predicted_peak_mgdl", "predicted_peak_time"])
        df["ts"] = pd.to_datetime(df["ts"])
        return df

    # events (notifications that Mo actually sent)
    def add_event(self, user_id: str, ts, kind: str, severity: str, title: str, message: str, payload: dict) -> None:
        self._exec("INSERT INTO events (user_id, ts, kind, severity, title, message, payload) VALUES (?,?,?,?,?,?,?)",
                   (user_id, iso(ts), kind, severity, title, message, json.dumps(payload, default=float)))

    def get_events(self, user_id: str, since=None) -> list[dict]:
        """Newest first, title and message in the request's language (payload["en"] holds the English
        texts; older rows without it stay in French)."""
        sql, params = "SELECT * FROM events WHERE user_id = ?", [user_id]
        if since is not None:
            sql, params = sql + " AND ts >= ?", params + [iso(since)]
        out = []
        english = lang() == "en"
        for r in self._query(sql + " ORDER BY ts DESC", params):
            d = dict(r)
            d["payload"] = json.loads(d["payload"]) if d["payload"] else {}
            en = d["payload"].pop("en", None)
            if english and isinstance(en, dict):
                d["title"], d["message"] = en.get("title") or d["title"], en.get("message") or d["message"]
            out.append(d)
        return out

    def last_event_time(self, user_id: str, kind: str) -> pd.Timestamp | None:
        rows = self._query("SELECT MAX(ts) AS ts FROM events WHERE user_id = ? AND kind = ?", (user_id, kind))
        return pd.Timestamp(rows[0]["ts"]) if rows and rows[0]["ts"] else None

    def count_events(self, user_id: str, since, severities: tuple[str, ...]) -> int:
        marks = ",".join("?" * len(severities))
        rows = self._query(f"SELECT COUNT(*) AS n FROM events WHERE user_id = ? AND ts >= ? AND severity IN ({marks})",
                           (user_id, iso(since), *severities))
        return int(rows[0]["n"])

    # sync status
    def set_sync_status(self, user_id: str, attempt, success=None, error: str | None = None, added: int = 0) -> None:
        prev = self.get_sync_status(user_id) or {}
        self._exec(
            "INSERT OR REPLACE INTO sync_status (user_id, last_attempt, last_success, last_error, readings_added) "
            "VALUES (?,?,?,?,?)",
            (user_id, iso(attempt), iso(success) if success is not None else prev.get("last_success"), error, added),
        )

    def get_sync_status(self, user_id: str) -> dict | None:
        rows = self._query("SELECT * FROM sync_status WHERE user_id = ?", (user_id,))
        return dict(rows[0]) if rows else None
