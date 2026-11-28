"""Early-warning signals and Mo's messages.

Rules are deliberately simple and auditable. Every message says what is happening, one concrete
action, and when to look again. Mo never gives an insulin dose, and the sensor's own alarm stays
the reference for lows.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass, field

import pandas as pd

from . import features as F
from .report import episodes, risk_window

URGENT, WARNING, INFO, DOCTOR = "urgent", "warning", "info", "doctor"

COOLDOWN_MIN = {
    "very_low": 15, "low": 15, "hypo_risk": 30, "rapid_fall": 30, "high_coming": 60,
    "high_persistent": 240, "risk_window": 20 * 60, "doctor_severe_lows": 3 * 24 * 60, "doctor_low_tir": 7 * 24 * 60,
}


@dataclass
class Event:
    kind: str
    severity: str
    title: str
    message: str
    data: dict = field(default_factory=dict)

    def to_dict(self) -> dict:
        return asdict(self)


def _pct(p: float) -> int:
    return int(round(p * 100))


def detect(forecast: dict, history: pd.Series, now: pd.Timestamp, hypo_thr: float = 0.5, high_thr: float = 0.5) -> list[Event]:
    """Events for the current moment. `history`: the person's readings (local time -> mg/dL)."""
    events: list[Event] = []
    if forecast.get("status") not in ("ok", "insufficient_data"):
        return events
    g = forecast["current"]["glucose_mgdl"]
    ok = forecast.get("status") == "ok"
    rate = (forecast.get("trend") or {}).get("rate_mgdl_per_min")
    risk = forecast.get("risk") or {}

    if g < 54:
        events.append(Event("very_low", URGENT, "Glycémie très basse",
                            f"Ta glycémie est à {g} mg/dL. Prends tout de suite 15 g de sucre rapide (3 morceaux de "
                            f"sucre ou un petit verre de jus), puis regarde à nouveau dans 15 minutes. Si tu te sens "
                            f"mal ou si ça ne remonte pas, préviens quelqu'un près de toi.", {"glucose": g}))
    elif g < 70:
        events.append(Event("low", URGENT, "Glycémie basse",
                            f"Ta glycémie est à {g} mg/dL. Prends 15 g de sucre rapide et regarde à nouveau dans "
                            f"15 minutes. L'alarme de ton capteur reste la référence.", {"glucose": g}))
    elif ok and risk.get("hypo_within_60min", 0) >= hypo_thr:
        p = risk["hypo_within_60min"]
        speed = f" ({abs(rate):.1f} mg/dL par minute)".replace(".", ",") if rate is not None and rate < 0 else ""
        events.append(Event("hypo_risk", WARNING, "Hypo possible dans l'heure",
                            f"Ta glycémie descend{speed} et pourrait passer sous 70 dans l'heure (risque estimé "
                            f"{_pct(p)} %). Rien d'urgent : garde 15 g de sucre à portée de main et on regarde à "
                            f"nouveau dans 15 minutes.", {"probability": p, "glucose": g, "rate": rate}))
    elif rate is not None and rate <= -3 and 100 <= g <= 180:
        events.append(Event("rapid_fall", INFO, "Ta glycémie baisse vite",
                            "Ta glycémie baisse assez vite. Pas d'inquiétude pour l'instant, je garde un œil dessus. "
                            "Regarde à nouveau dans 15 minutes.", {"glucose": g, "rate": rate}))

    if ok and g <= 250 and risk.get("above_250_within_60min", 0) >= high_thr:
        p = risk["above_250_within_60min"]
        events.append(Event("high_coming", WARNING, "Ta glycémie monte",
                            f"Ta glycémie monte et pourrait dépasser 250 dans l'heure (risque estimé {_pct(p)} %). "
                            f"Bois un verre d'eau. Si ton médecin t'a donné un plan de correction, c'est le bon "
                            f"moment pour le regarder.", {"probability": p, "glucose": g}))

    if history.empty:
        return events
    s = F.regularize(history).dropna()
    last4h = s[s.index > now - pd.Timedelta("4h")]
    if len(last4h) >= 44 and (last4h > 250).all():
        events.append(Event("high_persistent", DOCTOR, "Glycémie haute depuis 4 h",
                            "Ta glycémie est au-dessus de 250 depuis plus de 4 heures. Si tu as un lecteur de "
                            "cétones, vérifie-les. Si tu ne te sens pas bien, contacte ton médecin ou un médecin "
                            "d'Alan Clinic.", {"hours": 4}))

    pattern = risk_window(s[s.index <= now]) if len(s) > 7 * 200 else None
    if pattern and pattern.get("p_peak_if_high_before_pct") and now.hour == pattern["check_hour"] and g > 180:
        events.append(Event("risk_window", INFO, "Ton créneau à risque arrive",
                            f"Chez toi, quand la glycémie dépasse 180 vers {pattern['check_hour']} h, le créneau "
                            f"{pattern['window']} dépasse souvent 250 ({pattern['p_peak_if_high_before_pct']:.0f} % "
                            f"des fois sur {pattern['days']} jours). Un repas un peu moins riche en glucides, ou un "
                            f"horaire d'insuline revu avec ton médecin, peut aider.", pattern))

    week = s[s.index > now - pd.Timedelta(days=7)]
    severe = episodes(week, 54, below=True)
    if len(severe) >= 3:
        events.append(Event("doctor_severe_lows", DOCTOR, "À voir avec ton médecin",
                            f"Tu as eu {len(severe)} épisodes sous 54 mg/dL cette semaine. Ça vaut le coup d'en "
                            f"parler à ton médecin : je peux préparer un résumé à lui envoyer.", {"count": len(severe)}))
    two_weeks = s[s.index > now - pd.Timedelta(days=14)]
    if two_weeks.index.normalize().nunique() >= 7:
        tir = float(((two_weeks >= 70) & (two_weeks <= 180)).mean() * 100)
        if tir < 50:
            events.append(Event("doctor_low_tir", DOCTOR, "À voir avec ton médecin",
                                f"Ces deux dernières semaines, ta glycémie a été dans la cible {tir:.0f} % du temps. "
                                f"Un point avec ton médecin pourrait aider à ajuster ton traitement. Je peux préparer "
                                f"le rapport.", {"in_range_pct": round(tir, 1)}))
    return events


def headline(forecast: dict, events: list[Event]) -> dict:
    """One calm sentence for the top of the screen, about right now. Doctor suggestions are shown
    elsewhere (status.doctor_suggestions), so they never crowd out the live message."""
    events = [e for e in events if e.severity != DOCTOR]
    if events:
        top = sorted(events, key=lambda e: [URGENT, WARNING, INFO].index(e.severity))[0]
        return {"severity": top.severity, "title": top.title, "message": top.message, "kind": top.kind}
    status = forecast.get("status")
    if status != "ok":
        return {"severity": "info", "title": "En attente de données", "kind": status,
                "message": forecast.get("message", "Je n'ai pas encore assez de mesures.")}
    g = forecast["current"]["glucose_mgdl"]
    label = forecast["trend"]["label"]
    rate = forecast["trend"].get("rate_mgdl_per_min") or 0.0
    in_60 = next(p for p in forecast["curve"] if p["minutes"] == 60)
    if rate <= -2:
        msg = f"Ta glycémie baisse assez vite ({g} mg/dL). Pas d'alerte pour l'instant : je surveille l'heure qui vient."
    elif rate >= 2:
        msg = f"Ta glycémie monte assez vite ({g} mg/dL). Pas d'alerte pour l'instant : je surveille l'heure qui vient."
    elif 70 <= g <= 180 and 70 <= in_60["median"] <= 180:
        msg = f"Tout va bien : ta glycémie est {label} à {g} mg/dL et devrait rester dans ta cible dans l'heure."
    elif g > 180 and rate > 0.5:
        msg = f"Ta glycémie est haute ({g} mg/dL) et monte encore. Je surveille l'heure qui vient."
    elif g > 180 and in_60["median"] < g - 15:
        msg = f"Ta glycémie est à {g} mg/dL et devrait redescendre vers {in_60['median']} dans l'heure."
    elif g > 180:
        msg = f"Ta glycémie est à {g} mg/dL. Pas d'alerte pour l'instant, je surveille l'heure qui vient."
    else:
        msg = f"Ta glycémie est à {g} mg/dL, {label}. Je surveille l'heure qui vient."
    calm = 70 <= g <= 180 and abs(rate) < 2
    return {"severity": "ok", "title": "Tout est sous contrôle" if calm else "Je surveille", "message": msg,
            "kind": "summary"}
