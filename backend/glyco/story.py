"""Mo tells the person's day: a few gentle cards that explain, from their own data, rather than list stats.

Claude writes the cards from a compact summary of the day (glucose, meals and their peaks, alerts, the
forecast). Generating takes a few seconds, so it runs in a background thread and is cached until the day
changes meaningfully (a new meal, a new alert, glucose leaving or entering the range, or 90 minutes).
Until Claude answers, and whenever it can't, rule-based cards written in the same tone are served.
"""
from __future__ import annotations

import json
import logging
import threading
import time
from typing import Literal

import pandas as pd
from pydantic import BaseModel, Field

from . import llm
from .service import GlycoService

log = logging.getLogger("glyco")

LOW, HIGH = 70, 180
TOPICS = ("hypo", "hyper-cetones", "fleches", "temps-cible", "glucides", "sport", "soirees-alcool", "malade",
          "voyage", "conduire", "moral", "droits")
Topic = Literal["hypo", "hyper-cetones", "fleches", "temps-cible", "glucides", "sport", "soirees-alcool", "malade",
                "voyage", "conduire", "moral", "droits"]


class StoryCard(BaseModel):
    emoji: str = Field(description="One emoji")
    title: str = Field(description="Very short title, max 30 characters, in French")
    text: str = Field(description="1 or 2 short sentences, max 140 characters, in French, tutoiement")
    topic: Topic | None = Field(default=None, description="Guide topic to read more, only if clearly relevant")


class Story(BaseModel):
    cards: list[StoryCard] = Field(description="Exactly 2 cards")


SYSTEM = """You are Mo, the gentle companion of the Alan health app, for a person who has just learned they have type 1 diabetes. You write 2 tiny cards for their home screen, in French, from their own data of today.

At Alan, what matters most is to be gentle. The goal is to help them understand their diabetes: link what they did to what their glucose does, and say it is normal when it is.

Exactly 2 cards, VERY short (1 or 2 sentences, 140 characters max each, title 30 characters max):
1. Cause → effect of the most meaningful moment: "Tu as mangé une pizza à 15h54 : ta glycémie va monter vers 140 vers 17h, c'est normal." or "Ton creux de 15h20 : ton corps manquait de sucre, et tu es bien remonté·e."
2. What comes next and one tiny helpful thing, or a warm word if all is calm.

Rules:
- Tutoiement, simple everyday words (no jargon), warm. Inclusive form ("monté·e") when gender matters.
- Never guilt, never "tu aurais dû", "mauvais", "interdit". Highs and lows are information, not failures.
- At most one number per card. No statistics.
- Never an insulin dose, never a treatment change, never a diagnosis. If something is worrying, gently suggest talking to their doctor.
- Only facts present in the data. If there is little data, say it simply.
- `topic`: only when a guide topic clearly helps (ids: hypo, hyper-cetones, fleches, temps-cible, glucides, sport, soirees-alcool, malade, voyage, conduire, moral, droits).
"""


def _hm(ts) -> str:
    t = pd.Timestamp(ts)
    return f"{t.hour}h{t.minute:02d}" if t.minute else f"{t.hour}h"


class StoryDesk:
    def __init__(self, service: GlycoService, refresh_s: int = 90 * 60):
        self.service = service
        self.refresh_s = refresh_s
        self._cache: dict[str, dict] = {}
        self._running: set[str] = set()
        self._lock = threading.Lock()

    # ---------- data ----------
    def facts(self, user_id: str) -> dict:
        """The compact summary of the day that Claude reads."""
        now = self.service.now_for(user_id)
        start = now.normalize()
        readings = self.service.storage.get_readings(user_id, start, now)
        status = self.service.status(user_id)
        fc = status.get("forecast") or {}
        cur = fc.get("current") or {}
        day: dict = {"readings": int(len(readings))}
        if len(readings) >= 3:
            g = readings.astype(float)
            day |= {
                "hours_covered": round((readings.index[-1] - readings.index[0]).total_seconds() / 3600, 1),
                "in_range_pct": round(float(((g >= LOW) & (g <= HIGH)).mean() * 100)),
                "mean": round(float(g.mean())),
                "highest": {"mgdl": round(float(g.max())), "at": _hm(g.idxmax())},
                "lowest": {"mgdl": round(float(g.min())), "at": _hm(g.idxmin())},
                "low_moments": [_hm(t) for t, v in g[(g < LOW) & (g.shift(fill_value=999) >= LOW)].items()][:5],
                "high_moments": [_hm(t) for t, v in g[(g > HIGH) & (g.shift(fill_value=0) <= HIGH)].items()][:5],
                # the curve every 30 min, to describe its shape
                "curve_30min": [{"at": _hm(t), "mgdl": round(float(v))} for t, v in g.resample("30min").mean().dropna().items()],
            }
        meals = [m for m in self.service.meal_outcomes(user_id, hours=24) if (m.get("carbs") or 0) > 0
                 and pd.Timestamp(m["ts"]) >= start]
        details = lambda m: (m.get("details") or {}).get("dish_name") or m.get("description")  # noqa: E731
        curve = fc.get("curve") or []
        in_60 = next((p for p in curve if p.get("minutes") == 60), None)
        in_120 = next((p for p in curve if p.get("minutes") == 120), None)
        return {
            "now": _hm(now),
            "part_of_day": "matin" if now.hour < 12 else "après-midi" if now.hour < 18 else "soir" if now.hour < 23 else "nuit",
            "glucose_now": cur.get("glucose_mgdl"),
            "trend": (fc.get("trend") or {}).get("label"),
            "forecast_60min": in_60 and {"median": in_60.get("median"), "low": in_60.get("low"), "high": in_60.get("high")},
            "forecast_120min": in_120 and {"median": in_120.get("median")},
            "active_alerts": [s.get("title") for s in status.get("active_signals") or []],
            "day": day,
            "meals_today": [{
                "at": _hm(m["ts"]), "slot": m.get("label"), "what": details(m), "carbs_g": round(m["carbs"]),
                "glucose_before": m.get("glucose_at_meal_mgdl"), "peak": m.get("peak_mgdl"),
                "peak_at": m.get("peak_time") and _hm(m["peak_time"]), "still_digesting": m.get("status") == "en-cours",
            } for m in meals],
            "alerts_sent_today": [e["title"] for e in self.service.storage.get_events(user_id, start)][:6],
        }

    def _fingerprint(self, f: dict) -> str:
        g = f.get("glucose_now")
        zone = "none" if g is None else "low" if g < LOW else "high" if g > HIGH else "in"
        return json.dumps([f["day"].get("readings", 0) > 0, len(f["meals_today"]), len(f["alerts_sent_today"]), zone,
                           f["part_of_day"]])

    # ---------- the story ----------
    def get(self, user_id: str) -> dict:
        """Cached story, or rule-based cards while Claude writes a fresh one in the background."""
        self.service.user(user_id)
        facts = self.facts(user_id)
        fp = self._fingerprint(facts)
        with self._lock:
            cached = self._cache.get(user_id)
            fresh = cached and cached["fp"] == fp and time.time() - cached["at"] < self.refresh_s
            if fresh:
                return {**cached["story"], "pending": False}
            if user_id not in self._running:
                self._running.add(user_id)
                threading.Thread(target=self._generate, args=(user_id, facts, fp), daemon=True).start()
        previous = cached["story"] if cached else {"cards": fallback_cards(facts), "source": "regles"}
        return {**previous, "pending": True}

    def _generate(self, user_id: str, facts: dict, fp: str) -> None:
        try:
            story = llm.ask(SYSTEM, "Données de la journée (JSON) :\n" + json.dumps(facts, ensure_ascii=False), Story)
            result = {"cards": [c.model_dump() for c in story.cards[:2]], "source": "claude"}
        except Exception as e:  # noqa: BLE001 - any failure: gentle rule-based cards instead
            log.warning("story: Claude unavailable (%s), rule-based cards", e)
            result = {"cards": fallback_cards(facts), "source": "regles"}
        with self._lock:
            self._cache[user_id] = {"fp": fp, "at": time.time(), "story": result}
            self._running.discard(user_id)


def fallback_cards(f: dict) -> list[dict]:
    """Same tone as Claude, from simple rules: what happened, then what comes next."""
    cards: list[dict] = []
    day, meals = f["day"], f["meals_today"]
    g = f.get("glucose_now")
    if not day.get("readings"):
        return [{"emoji": "🌱", "title": "La journée commence", "topic": None,
                 "text": "Je n'ai pas encore assez de mesures pour te raconter ta journée. Je te fais un point dès que ta courbe se remplit."}]
    done = [m for m in meals if m["peak"] and not m["still_digesting"]]
    if done:
        m = max(done, key=lambda m: (m["peak"] or 0) - (m["glucose_before"] or m["peak"]))
        rise = m["glucose_before"] and m["peak"] - m["glucose_before"]
        what = (m["what"] or m["slot"] or "repas").lower()
        text = f"Ton {what} de {m['at']} t'a fait monter vers {m['peak']}, puis ça redescend : c'est normal."
        if rise and rise < 40:
            text = f"Après ton {what} de {m['at']}, ta courbe est restée douce. Ce repas te réussit bien."
        cards.append({"emoji": "🍽️", "title": "Ton repas", "text": text, "topic": "glucides"})
    if day.get("low_moments"):
        at = day["low_moments"][-1]
        cards.append({"emoji": "🍬", "title": "Ton petit creux", "topic": "hypo",
                      "text": f"Vers {at}, ton corps manquait de sucre. Tu es bien remonté·e."})
    elif day.get("in_range_pct", 0) >= 70:
        cards.append({"emoji": "🌿", "title": "Journée tranquille", "topic": "temps-cible",
                      "text": "Tu es resté·e presque tout le temps dans ta zone. Ce que tu fais marche."})
    if g is not None and f.get("forecast_60min"):
        target = f["forecast_60min"]["median"]
        if g > HIGH:
            text = f"Un peu haut, je te vois vers {target} dans 1 h. Quelques pas peuvent aider."
        elif target is not None and target < 80:
            text = f"Je te vois vers {target} dans 1 h. Garde un sucre sur toi, je te préviens."
        else:
            text = f"Dans 1 h, je te vois vers {target}. Rien à faire, profite."
        cards.append({"emoji": "🔭", "title": "La suite", "text": text, "topic": None})
    return cards[:2] or [{"emoji": "🌿", "title": "Je veille sur ta courbe", "topic": None,
                          "text": "Rien de particulier pour l'instant. Je te raconte ta journée au fil des heures."}]
