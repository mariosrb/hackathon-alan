"""Early-warning signals and Mo's messages.

Rules are deliberately simple and auditable. Every message says what is happening, one concrete
action, and when to look again. Mo never gives an insulin dose, and the sensor's own alarm stays
the reference for lows.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass, field

import pandas as pd

from . import features as F
from .i18n import lang, tr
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
    title: str  # French, as stored
    message: str
    data: dict = field(default_factory=dict)
    en: dict = field(default_factory=dict)  # {"title", "message"} in English

    def to_dict(self) -> dict:
        """For the API, in the request's language (same keys as before: kind, severity, title, message, data)."""
        d = asdict(self)
        en = d.pop("en")
        if lang() == "en" and en:
            d["title"], d["message"] = en["title"], en["message"]
        return d

    def payload(self) -> dict:
        """What is stored with the notification: its data, plus the English texts."""
        return (self.data | {"en": self.en}) if self.en else self.data


def _event(kind: str, severity: str, fr: tuple[str, str], en: tuple[str, str], data: dict | None = None) -> Event:
    """An event written in both languages: fr and en are (title, message)."""
    return Event(kind, severity, fr[0], fr[1], data or {}, {"title": en[0], "message": en[1]})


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
        events.append(_event("very_low", URGENT, ("Glycémie très basse",
                             f"Ta glycémie est à {g} mg/dL. Prends tout de suite 15 g de sucre rapide (3 morceaux de "
                             f"sucre ou un petit verre de jus), puis regarde à nouveau dans 15 minutes. Si tu te sens "
                             f"mal ou si ça ne remonte pas, préviens quelqu'un près de toi."),
                             ("Very low glucose",
                              f"Your glucose is at {g} mg/dL. Take 15 g of fast-acting sugar right now (3 sugar cubes "
                              f"or a small glass of juice), then check again in 15 minutes. If you feel unwell or it "
                              f"doesn't come back up, tell someone near you."), {"glucose": g}))
    elif g < 70:
        events.append(_event("low", URGENT, ("Glycémie basse",
                             f"Ta glycémie est à {g} mg/dL. Prends 15 g de sucre rapide et regarde à nouveau dans "
                             f"15 minutes. L'alarme de ton capteur reste la référence."),
                             ("Low glucose",
                              f"Your glucose is at {g} mg/dL. Take 15 g of fast-acting sugar and check again in "
                              f"15 minutes. Your sensor's alarm is still the one to trust."), {"glucose": g}))
    elif ok and risk.get("hypo_within_60min", 0) >= hypo_thr:
        p = risk["hypo_within_60min"]
        falling = rate is not None and rate < 0
        speed = f" ({abs(rate):.1f} mg/dL par minute)".replace(".", ",") if falling else ""
        speed_en = f" ({abs(rate):.1f} mg/dL per minute)" if falling else ""
        events.append(_event("hypo_risk", WARNING, ("Hypo possible dans l'heure",
                             f"Ta glycémie descend{speed} et pourrait passer sous 70 dans l'heure (risque estimé "
                             f"{_pct(p)} %). Rien d'urgent : garde 15 g de sucre à portée de main et on regarde à "
                             f"nouveau dans 15 minutes."),
                             ("Possible low within the hour",
                              f"Your glucose is going down{speed_en} and could drop below 70 within the hour "
                              f"(estimated risk {_pct(p)}%). Nothing urgent: keep 15 g of sugar close at hand and "
                              f"we'll check again in 15 minutes."), {"probability": p, "glucose": g, "rate": rate}))
    elif rate is not None and rate <= -3 and 100 <= g <= 180:
        events.append(_event("rapid_fall", INFO, ("Ta glycémie baisse vite",
                             "Ta glycémie baisse assez vite. Pas d'inquiétude pour l'instant, je garde un œil dessus. "
                             "Regarde à nouveau dans 15 minutes."),
                             ("Your glucose is falling fast",
                              "Your glucose is going down quite fast. Nothing to worry about for now, I'm keeping an "
                              "eye on it. Check again in 15 minutes."), {"glucose": g, "rate": rate}))

    if ok and g <= 250 and risk.get("above_250_within_60min", 0) >= high_thr:
        p = risk["above_250_within_60min"]
        events.append(_event("high_coming", WARNING, ("Ta glycémie monte",
                             f"Ta glycémie monte et pourrait dépasser 250 dans l'heure (risque estimé {_pct(p)} %). "
                             f"Bois un verre d'eau. Si ton médecin t'a donné un plan de correction, c'est le bon "
                             f"moment pour le regarder."),
                             ("Your glucose is rising",
                              f"Your glucose is rising and could go above 250 within the hour (estimated risk "
                              f"{_pct(p)}%). Drink a glass of water. If your doctor gave you a correction plan, now "
                              f"is a good time to look at it."), {"probability": p, "glucose": g}))

    if history.empty:
        return events
    s = F.regularize(history).dropna()
    last4h = s[s.index > now - pd.Timedelta("4h")]
    if len(last4h) >= 44 and (last4h > 250).all():
        events.append(_event("high_persistent", DOCTOR, ("Glycémie haute depuis 4 h",
                             "Ta glycémie est au-dessus de 250 depuis plus de 4 heures. Si tu as un lecteur de "
                             "cétones, vérifie-les. Si tu ne te sens pas bien, contacte ton médecin ou un médecin "
                             "d'Alan Clinic."),
                             ("High glucose for 4 hours",
                              "Your glucose has been above 250 for more than 4 hours. If you have a ketone meter, "
                              "check your ketones. If you don't feel well, contact your doctor or a doctor at Alan "
                              "Clinic."), {"hours": 4}))

    pattern = risk_window(s[s.index <= now]) if len(s) > 7 * 200 else None
    if pattern and pattern.get("p_peak_if_high_before_pct") and now.hour == pattern["check_hour"] and g > 180:
        events.append(_event("risk_window", INFO, ("Ton créneau à risque arrive",
                             f"Chez toi, quand la glycémie dépasse 180 vers {pattern['check_hour']} h, le créneau "
                             f"{pattern['window']} dépasse souvent 250 ({pattern['p_peak_if_high_before_pct']:.0f} % "
                             f"des fois sur {pattern['days']} jours). Un repas un peu moins riche en glucides, ou un "
                             f"horaire d'insuline revu avec ton médecin, peut aider."),
                             ("Your tricky time of day is coming",
                              f"For you, when glucose goes above 180 around {pattern['check_hour']}:00, the "
                              f"{pattern['window']} window often goes above 250 "
                              f"({pattern['p_peak_if_high_before_pct']:.0f}% of the time over {pattern['days']} days). "
                              f"A meal a little lighter in carbs, or insulin timing reviewed with your doctor, can "
                              f"help."), pattern))

    week = s[s.index > now - pd.Timedelta(days=7)]
    severe = episodes(week, 54, below=True)
    if len(severe) >= 3:
        events.append(_event("doctor_severe_lows", DOCTOR, ("À voir avec ton médecin",
                             f"Tu as eu {len(severe)} épisodes sous 54 mg/dL cette semaine. Ça vaut le coup d'en "
                             f"parler à ton médecin : je peux préparer un résumé à lui envoyer."),
                             ("Worth a chat with your doctor",
                              f"You had {len(severe)} episodes below 54 mg/dL this week. It's worth talking to your "
                              f"doctor about it: I can prepare a summary to send them."), {"count": len(severe)}))
    two_weeks = s[s.index > now - pd.Timedelta(days=14)]
    if two_weeks.index.normalize().nunique() >= 7:
        tir = float(((two_weeks >= 70) & (two_weeks <= 180)).mean() * 100)
        if tir < 50:
            events.append(_event("doctor_low_tir", DOCTOR, ("À voir avec ton médecin",
                                 f"Ces deux dernières semaines, ta glycémie a été dans la cible {tir:.0f} % du temps. "
                                 f"Un point avec ton médecin pourrait aider à ajuster ton traitement. Je peux préparer "
                                 f"le rapport."),
                                 ("Worth a chat with your doctor",
                                  f"Over the last two weeks, your glucose was in your target range {tir:.0f}% of the "
                                  f"time. A check-in with your doctor could help adjust your treatment. I can prepare "
                                  f"the report."), {"in_range_pct": round(tir, 1)}))
    return events


def headline(forecast: dict, events: list[Event]) -> dict:
    """One calm sentence for the top of the screen, about right now. Doctor suggestions are shown
    elsewhere (status.doctor_suggestions), so they never crowd out the live message."""
    events = [e for e in events if e.severity != DOCTOR]
    if events:
        top = sorted(events, key=lambda e: [URGENT, WARNING, INFO].index(e.severity))[0].to_dict()
        return {"severity": top["severity"], "title": top["title"], "message": top["message"], "kind": top["kind"]}
    status = forecast.get("status")
    if status != "ok":
        return {"severity": "info", "title": tr("En attente de données", "Waiting for data"), "kind": status,
                "message": forecast.get("message", tr("Je n'ai pas encore assez de mesures.",
                                                      "I don't have enough readings yet."))}
    g = forecast["current"]["glucose_mgdl"]
    label = forecast["trend"]["label"]
    rate = forecast["trend"].get("rate_mgdl_per_min") or 0.0
    in_60 = next(p for p in forecast["curve"] if p["minutes"] == 60)
    if rate <= -2:
        msg = tr(f"Ta glycémie baisse assez vite ({g} mg/dL). Pas d'alerte pour l'instant : je surveille l'heure qui vient.",
                 f"Your glucose is going down quite fast ({g} mg/dL). No alert for now: I'm watching the next hour.")
    elif rate >= 2:
        msg = tr(f"Ta glycémie monte assez vite ({g} mg/dL). Pas d'alerte pour l'instant : je surveille l'heure qui vient.",
                 f"Your glucose is going up quite fast ({g} mg/dL). No alert for now: I'm watching the next hour.")
    elif 70 <= g <= 180 and 70 <= in_60["median"] <= 180:
        msg = tr(f"Tout va bien : ta glycémie est {label} à {g} mg/dL et devrait rester dans ta cible dans l'heure.",
                 f"All good: your glucose is at {g} mg/dL, {label}, and should stay in your target range over the "
                 f"next hour.")
    elif g > 180 and rate > 0.5:
        msg = tr(f"Ta glycémie est haute ({g} mg/dL) et monte encore. Je surveille l'heure qui vient.",
                 f"Your glucose is high ({g} mg/dL) and still rising. I'm watching the next hour.")
    elif g > 180 and in_60["median"] < g - 15:
        msg = tr(f"Ta glycémie est à {g} mg/dL et devrait redescendre vers {in_60['median']} dans l'heure.",
                 f"Your glucose is at {g} mg/dL and should come back down towards {in_60['median']} within the hour.")
    elif g > 180:
        msg = tr(f"Ta glycémie est à {g} mg/dL. Pas d'alerte pour l'instant, je surveille l'heure qui vient.",
                 f"Your glucose is at {g} mg/dL. No alert for now, I'm watching the next hour.")
    else:
        msg = tr(f"Ta glycémie est à {g} mg/dL, {label}. Je surveille l'heure qui vient.",
                 f"Your glucose is at {g} mg/dL, {label}. I'm watching the next hour.")
    calm = 70 <= g <= 180 and abs(rate) < 2
    return {"severity": "ok", "title": tr("Tout est sous contrôle", "Everything is under control") if calm
            else tr("Je surveille", "I'm keeping watch"), "message": msg, "kind": "summary"}
