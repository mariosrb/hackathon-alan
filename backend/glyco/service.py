"""Business logic shared by the API and the background loops."""
from __future__ import annotations

import json
import logging
from datetime import datetime
from zoneinfo import ZoneInfo

import pandas as pd

from . import signals as S
from .config import Settings
from .i18n import tr
from .model import Forecaster
from .report import build_report
from .sources import LibreLinkUpSource, Replay, load_recording, pick_start
from .storage import Storage

log = logging.getLogger("glyco")
DIABETES_TYPES = ("T1D", "T2D", "prediabetes", "none", "unknown")


class UserNotFound(KeyError):
    pass


def forecast_peak(forecast: dict) -> dict | None:
    """Highest predicted point within 2 h, if the curve goes up at all."""
    if forecast.get("status") != "ok":
        return None
    start = forecast["curve"][0]["median"]
    top = max(forecast["curve"][1:], key=lambda p: p["median"])
    if top["median"] <= start:
        return None
    return {"glucose_mgdl": top["median"], "time": top["time"], "minutes": top["minutes"]}


def meal_slot(ts: pd.Timestamp) -> str:
    h = ts.hour
    return (tr("Petit-déj", "Breakfast") if 4 <= h < 11 else tr("Déjeuner", "Lunch") if 11 <= h < 15
            else tr("Goûter", "Afternoon snack") if 15 <= h < 18 else tr("Dîner", "Dinner") if 18 <= h < 23
            else tr("Collation", "Snack"))


class GlycoService:
    def __init__(self, settings: Settings, storage: Storage, forecaster: Forecaster, llu_source=None):
        self.settings, self.storage, self.forecaster = settings, storage, forecaster
        self.tz = ZoneInfo(settings.timezone)
        self.replays: dict[str, Replay] = {}
        self.llu = llu_source
        if self.llu is None and settings.librelinkup_configured:
            self.llu = LibreLinkUpSource(settings.llu_email, settings.llu_password, settings.llu_region,
                                         settings.llu_patient_index, settings.timezone, app_version=settings.llu_version)
        if self.llu is not None:
            storage.upsert_user(settings.llu_user_id, settings.llu_user_name, settings.llu_diabetes_type, "librelinkup")

    # time
    def wall_now(self) -> pd.Timestamp:
        return pd.Timestamp(datetime.now(self.tz).replace(tzinfo=None))

    def now_for(self, user_id: str) -> pd.Timestamp:
        rp = self.replays.get(user_id)
        return rp.virtual_now() if rp else self.wall_now()

    def to_local(self, t) -> pd.Timestamp:
        """Any datetime -> local wall-clock time without zone (the storage convention).
        A datetime without zone is taken as already local."""
        ts = pd.Timestamp(t)
        return ts.tz_convert(self.tz).tz_localize(None) if ts.tzinfo is not None else ts

    def to_aware(self, local: pd.Timestamp) -> datetime:
        """Local wall-clock time -> datetime with its zone, for code that wants aware datetimes (meal/)."""
        return pd.Timestamp(local).to_pydatetime().replace(tzinfo=self.tz)

    def user(self, user_id: str) -> dict:
        u = self.storage.get_user(user_id)
        if u is None:
            raise UserNotFound(user_id)
        return u

    # core
    def _meals(self, user: dict, since, until) -> pd.DataFrame | None:
        if not user.get("logs_meals"):
            return None
        return self.storage.get_meals(user["id"], since, until)[["ts", "carbs", "insulin"]]

    def forecast(self, user_id: str) -> dict:
        user = self.user(user_id)
        now = self.now_for(user_id)
        readings = self.storage.get_readings(user_id, now - pd.Timedelta(hours=30), now)
        history = self.storage.get_readings(user_id, now - pd.Timedelta(days=14), now)
        meals = self._meals(user, now - pd.Timedelta(hours=5), now)
        return self.forecaster.forecast(readings, meals, user["diabetes_type"], now=now, history=history)

    def _signals(self, user_id: str, fc: dict, now: pd.Timestamp) -> list[S.Event]:
        history = self.storage.get_readings(user_id, now - pd.Timedelta(days=30), now)  # patterns need weeks
        return S.detect(fc, history, now, self.settings.hypo_threshold, self.settings.high_threshold)

    def process(self, user_id: str) -> list[S.Event]:
        """After new data: detect signals and send the ones that pass cooldown and the daily budget."""
        now = self.now_for(user_id)
        fc = self.forecast(user_id)
        sent = []
        for e in self._signals(user_id, fc, now):
            last = self.storage.last_event_time(user_id, e.kind)
            if last is not None and now - last < pd.Timedelta(minutes=S.COOLDOWN_MIN.get(e.kind, 60)):
                continue
            if e.severity in (S.WARNING, S.INFO):
                used = self.storage.count_events(user_id, now.normalize(), (S.WARNING, S.INFO))
                if used >= self.settings.max_messages_per_day:
                    continue
            self.storage.add_event(user_id, now, e.kind, e.severity, e.title, e.message, e.payload())
            sent.append(e)
        return sent

    def status(self, user_id: str) -> dict:
        user = self.user(user_id)
        now = self.now_for(user_id)
        fc = self.forecast(user_id)
        active = self._signals(user_id, fc, now)
        rp = self.replays.get(user_id)
        return {
            "user": user,
            "now": now.isoformat(),
            "timezone": self.settings.timezone,
            "forecast": fc,
            "mo": S.headline(fc, active),
            "active_signals": [e.to_dict() for e in active if e.severity != S.DOCTOR],
            "doctor_suggestions": [e.to_dict() for e in active if e.severity == S.DOCTOR],
            "notifications_24h": self.storage.get_events(user_id, now - pd.Timedelta(hours=24)),
            "sync": self.storage.get_sync_status(user_id),
            "sensor": self.llu.last_current if self.llu is not None and user_id == self.settings.llu_user_id else None,
            "replay": {"speed": rp.speed, "recording_time": rp.recording_now().isoformat(), "finished": rp.finished}
            if rp else None,
        }

    # ingestion
    def add_readings(self, user_id: str, points: list[tuple], source: str) -> int:
        self.user(user_id)
        added = self.storage.add_readings(user_id, points, source)
        if added:
            self.process(user_id)
        return added

    def sync_librelinkup(self) -> dict:
        if self.llu is None:
            raise RuntimeError(tr("LibreLinkUp n'est pas configuré (LIBRELINKUP_EMAIL / LIBRELINKUP_PASSWORD).",
                                  "LibreLinkUp is not set up (LIBRELINKUP_EMAIL / LIBRELINKUP_PASSWORD)."))
        uid, attempt = self.settings.llu_user_id, self.wall_now()
        try:
            points = self.llu.fetch()
        except Exception as e:
            self.storage.set_sync_status(uid, attempt, error=f"{type(e).__name__}: {e}")
            raise
        added = self.storage.add_readings(uid, points, "librelinkup")
        self.storage.set_sync_status(uid, attempt, success=attempt, added=added)
        if added:
            self.process(uid)
        return {"readings_received": len(points), "readings_added": added,
                "latest": points[-1][0].isoformat() if points else None}

    # replay (demo)
    def start_replay(self, user_id: str, source: str, scenario: str, speed: float, start: str | None = None,
                     history_days: float = 3) -> dict:
        """history_days of the recording are loaded at once (3 days unlock the personal profile,
        7 or more the person's risky time of day)."""
        series, meals, dtype = load_recording(source, self.settings)
        warmup = int(history_days * 24)
        t0, found = (pd.Timestamp(start), True) if start else pick_start(series, scenario, warmup_hours=warmup)
        self.replays.pop(user_id, None)
        self.storage.clear_user_data(user_id)
        self.storage.upsert_user(user_id, tr(f"Démo ({source})", f"Demo ({source})"), dtype, "replay",
                                 logs_meals=meals is not None)
        self.replays[user_id] = Replay(series, meals, t0, speed, warmup_hours=warmup, wall_now=self.wall_now())
        self.tick_replay(user_id)
        return {"user_id": user_id, "source": source, "scenario": scenario, "scenario_found": found, "speed": speed,
                "recording_start": t0.isoformat(), "virtual_now": self.now_for(user_id).isoformat()}

    def tick_replay(self, user_id: str) -> int:
        rp = self.replays.get(user_id)
        if rp is None:
            return 0
        points, meals = rp.due()
        if meals is not None:
            for _, m in meals.iterrows():
                self.storage.add_meal(user_id, m.ts, m.carbs if pd.notna(m.carbs) else None,
                                      m.insulin if pd.notna(m.insulin) else None, None, "replay")
        added = self.storage.add_readings(user_id, points, "replay") if points else 0
        if added:
            self.process(user_id)
        return added

    def stop_replay(self, user_id: str) -> bool:
        return self.replays.pop(user_id, None) is not None

    # meals
    def add_meal(self, user_id: str, carbs: float | None, insulin: float | None, description: str | None,
                 ts: pd.Timestamp | None = None, source: str = "manual", details: dict | None = None) -> dict:
        self.user(user_id)
        ts = pd.Timestamp(ts) if ts is not None else self.now_for(user_id)
        meal = self.storage.add_meal(user_id, ts, carbs, insulin, description, source, details)
        self.storage.set_logs_meals(user_id)
        self.process(user_id)
        forecast = self.forecast(user_id)
        peak = forecast_peak(forecast)
        if peak:  # what we expect from this meal, compared later with what really happened
            self.storage.set_meal_prediction(meal["id"], peak["glucose_mgdl"], pd.Timestamp(peak["time"]))
            meal = self.storage.get_meal(meal["id"])
        return {"meal": meal, "forecast": forecast}

    def meal_outcomes(self, user_id: str, hours: float = 24) -> list[dict]:
        """Meals of the last `hours`, each with its slot (Petit-déj…), the glucose at the meal, the peak
        we predicted and the peak that really happened in the 3 h after it."""
        self.user(user_id)
        now = self.now_for(user_id)
        meals = self.storage.get_meals(user_id, now - pd.Timedelta(hours=hours), now)
        readings = self.storage.get_readings(user_id, now - pd.Timedelta(hours=hours + 1), now)
        out = []
        for m in meals.to_dict(orient="records"):
            ts = pd.Timestamp(m["ts"])
            before = readings[(readings.index <= ts) & (readings.index > ts - pd.Timedelta("20min"))]
            after = readings[(readings.index >= ts) & (readings.index <= ts + pd.Timedelta("3h"))]
            details = json.loads(m["details"]) if isinstance(m["details"], str) else None
            out.append(m | {
                "ts": ts.isoformat(),
                "details": details,
                "label": meal_slot(ts),
                "glucose_at_meal_mgdl": round(float(before.iloc[-1])) if len(before) else None,
                "peak_mgdl": round(float(after.max())) if len(after) else None,
                "peak_time": after.idxmax().isoformat() if len(after) else None,
                "status": "en-cours" if now < ts + pd.Timedelta("2h") else "ok",
            })
        return out

    def connect(self, sensor: str = "libre", mode: str = "auto", scenario: str = "hypo", speed: float = 60) -> dict:
        """The app's "Connecter mon capteur": the real Libre (LibreLinkUp, from .env) when it is configured,
        otherwise a demo that replays recorded data. Returns the user to show and how much data came in."""
        live = mode == "live" or (mode == "auto" and sensor == "libre" and self.llu is not None)
        if live:
            if self.llu is None:
                raise RuntimeError(tr("Aucun capteur Libre n'est configuré (LLU_EMAIL / LLU_PASSWORD dans .env).",
                                      "No Libre sensor is set up yet (LLU_EMAIL / LLU_PASSWORD in .env)."))
            self.sync_librelinkup()
            user_id, source = self.settings.llu_user_id, "librelinkup"
        else:
            friend = sensor == "dexcom" and self.settings.friend_csv.exists()
            source = "friend" if friend else "hupa_t1d"
            user_id = "demo"
            self.start_replay(user_id, source, "evening" if friend and scenario == "hypo" else scenario, speed,
                              history_days=30 if friend else 3)
        now = self.now_for(user_id)
        recent = self.storage.get_readings(user_id, now - pd.Timedelta(hours=12), now)
        hours = (recent.index.max() - recent.index.min()).total_seconds() / 3600 if len(recent) > 1 else 0.0
        return {"user_id": user_id, "mode": "live" if live else "demo", "source": source,
                "hours_of_data": round(hours, 1), "readings": int(len(recent)), "status": self.status(user_id)}

    # report
    def report(self, user_id: str, days: int = 14) -> dict:
        user = self.user(user_id)
        now = self.now_for(user_id)
        readings = self.storage.get_readings(user_id, now - pd.Timedelta(days=max(days, 30)), now)
        rep = build_report(readings, days, end=now)
        rep["user"] = {"id": user["id"], "name": user["name"], "diabetes_type": user["diabetes_type"]}
        rep["generated_at"] = now.isoformat()
        rep["mo_notifications"] = self.storage.get_events(user_id, now - pd.Timedelta(days=days))[:50]
        rep["disclaimer"] = tr("Rapport informatif généré à partir des mesures du capteur. Il ne remplace pas "
                               "l'avis d'un professionnel de santé.",
                               "Informational report generated from the sensor's readings. It does not replace the "
                               "advice of a healthcare professional.")
        return rep
