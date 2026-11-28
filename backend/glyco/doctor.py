"""Talk to a doctor from Alan's medical team, with the person's data shared after explicit consent.

A "share" is a frozen copy of what the doctor sees: the 14-day report (time in range, mean, GMI, hypos,
hourly profile), the meals with their peaks, and Mo's alerts. It is stored as it was at sharing time, so
the doctor and the person look at the same thing. Messages form one thread per person.

Hackathon scope: no real doctor is connected. The medical team's first answers are automatic, clearly
written as acknowledgements, never as medical advice.
"""
from __future__ import annotations

import html
import json
import uuid

import pandas as pd

from .i18n import lang, tr
from .service import GlycoService
from .storage import iso

SCHEMA = """
CREATE TABLE IF NOT EXISTS doctor_shares (
    id TEXT PRIMARY KEY, user_id TEXT, created_at TEXT, days INTEGER, payload TEXT
);
CREATE TABLE IF NOT EXISTS doctor_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, ts TEXT, sender TEXT, text TEXT, share_id TEXT, text_en TEXT
);
CREATE INDEX IF NOT EXISTS idx_doctor_messages_user ON doctor_messages (user_id, id);
"""

TEAM = {"name": "Équipe médicale Alan", "title": "Médecins disponibles 7j/7 par messagerie"}
WELCOME = ("Bonjour ! Nous avons bien reçu tes données des {days} derniers jours : courbe, repas et alertes de Mo. "
           "Un médecin de l’équipe les regarde et te répond ici. Tu peux déjà nous écrire ce qui t’inquiète ou "
           "ce que tu veux comprendre.")
ACK = ("Merci, c’est noté. Un médecin regarde ta question avec tes données et te répond ici, en général dans "
       "l’heure en journée. Si tu te sens mal ou si ta glycémie reste sous 54 mg/dL, appelle le 15.")
WHAT_IS_SHARED = [
    "Ta courbe de glycémie et le temps passé dans ta zone",
    "Tes moyennes, ta variabilité et tes hypos",
    "Tes repas et l’effet de chacun sur ta glycémie",
    "Les alertes que Mo t’a envoyées",
]

# English versions. The medical team's messages are stored in both languages (text, text_en).
TEAM_EN = {"name": "Alan medical team", "title": "Doctors available 7 days a week by message"}
WELCOME_EN = ("Hello! We’ve received your data from the last {days} days: your curve, your meals and Mo’s alerts. "
              "A doctor from the team is looking at it and will answer you here. You can already write to us about "
              "what worries you or what you’d like to understand.")
ACK_EN = ("Thanks, got it. A doctor is looking at your question with your data and will answer you here, usually "
          "within the hour during the day. If you feel unwell or your glucose stays below 54 mg/dL, call 15 (SAMU) "
          "or 112.")
WHAT_IS_SHARED_EN = [
    "Your glucose curve and the time spent in your target range",
    "Your averages, your variability and your lows",
    "Your meals and how each one affected your glucose",
    "The alerts Mo sent you",
]


def team() -> dict:
    return TEAM_EN if lang() == "en" else TEAM


class DoctorDesk:
    def __init__(self, service: GlycoService):
        self.service = service
        self.storage = service.storage
        with self.storage._lock:
            self.storage._db.executescript(SCHEMA)
            columns = {r["name"] for r in self.storage._db.execute("PRAGMA table_info(doctor_messages)")}
            if "text_en" not in columns:  # databases created before the English version
                self.storage._db.execute("ALTER TABLE doctor_messages ADD COLUMN text_en TEXT")
            self.storage._db.commit()

    # ---------- sharing ----------
    def preview(self, user_id: str, days: int = 14) -> dict:
        """What would be shared, before the person agrees."""
        report = self.service.report(user_id, days)
        return {"days": days, "what": WHAT_IS_SHARED_EN if lang() == "en" else WHAT_IS_SHARED,
                "summary": self._summary(report, self._meals(user_id, days)), "team": team()}

    def share(self, user_id: str, days: int = 14) -> dict:
        report = self.service.report(user_id, days)
        meals = self._meals(user_id, days)
        now = self.service.now_for(user_id)
        share_id = uuid.uuid4().hex[:10]
        payload = {"id": share_id, "shared_at": now.isoformat(), "days": days, "team": team(),
                   "summary": self._summary(report, meals), "report": report, "meals": meals}
        self.storage._exec("INSERT INTO doctor_shares (id, user_id, created_at, days, payload) VALUES (?,?,?,?,?)",
                           (share_id, user_id, iso(now), days, json.dumps(payload, default=_json_default)))
        self._add(user_id, now, "doctor", WELCOME.format(days=days), share_id, WELCOME_EN.format(days=days))
        return {"share_id": share_id, "shared_at": payload["shared_at"], "summary": payload["summary"],
                "team": team(), "messages": self.messages(user_id)}

    def get_share(self, share_id: str) -> dict | None:
        rows = self.storage._query("SELECT payload FROM doctor_shares WHERE id = ?", (share_id,))
        return json.loads(rows[0]["payload"]) if rows else None

    def last_share(self, user_id: str) -> dict | None:
        rows = self.storage._query("SELECT id FROM doctor_shares WHERE user_id = ? ORDER BY created_at DESC LIMIT 1",
                                   (user_id,))
        return self.get_share(rows[0]["id"]) if rows else None

    # ---------- messages ----------
    def messages(self, user_id: str) -> list[dict]:
        """The thread, in the request's language when the message has an English version."""
        rows = self.storage._query("SELECT ts, sender, text, share_id, text_en FROM doctor_messages WHERE user_id = ? "
                                   "ORDER BY id", (user_id,))
        out = []
        for r in rows:
            m = dict(r)
            en = m.pop("text_en")
            if en and lang() == "en":
                m["text"] = en
            out.append(m)
        return out

    def send(self, user_id: str, text: str) -> list[dict]:
        if self.last_share(user_id) is None:
            raise PermissionError(tr("Partage d’abord tes données avec l’équipe médicale.",
                                     "Share your data with the medical team first."))
        now = self.service.now_for(user_id)
        history = self.messages(user_id)
        self._add(user_id, now, "me", text.strip())
        if not any(m["sender"] == "me" for m in history):  # first question: acknowledge, a doctor takes over
            self._add(user_id, now + pd.Timedelta(seconds=1), "doctor", ACK, text_en=ACK_EN)
        return self.messages(user_id)

    def _add(self, user_id: str, ts, sender: str, text: str, share_id: str | None = None,
             text_en: str | None = None) -> None:
        self.storage._exec("INSERT INTO doctor_messages (user_id, ts, sender, text, share_id, text_en) "
                           "VALUES (?,?,?,?,?,?)", (user_id, iso(ts), sender, text, share_id, text_en))

    # ---------- helpers ----------
    def _meals(self, user_id: str, days: int) -> list[dict]:
        keep = ("ts", "label", "description", "carbs", "insulin", "source", "glucose_at_meal_mgdl", "peak_mgdl",
                "peak_time", "predicted_peak_mgdl", "predicted_peak_time")
        meals = self.service.meal_outcomes(user_id, hours=days * 24)
        return [{k: m.get(k) for k in keep} for m in meals if (m.get("carbs") or 0) > 0]

    @staticmethod
    def _summary(report: dict, meals: list[dict]) -> dict:
        s = report.get("summary") or {}
        tir = s.get("time_in_ranges_pct") or {}
        ev = report.get("events") or {}
        return {
            "days_with_data": (report.get("period") or {}).get("days_with_data"),
            "sensor_coverage_pct": (report.get("period") or {}).get("sensor_coverage_pct"),
            "in_range_pct": tir.get("in_range"),
            "below_70_pct": _add(tir.get("low"), tir.get("very_low")),
            "above_180_pct": _add(tir.get("high"), tir.get("very_high")),
            "mean_mgdl": s.get("mean_mgdl"),
            "gmi_pct": s.get("gmi_pct"),
            "cv_pct": s.get("cv_pct"),
            "lows": ev.get("lows_below_70"),
            "severe_lows": ev.get("severe_lows_below_54"),
            "meals": len(meals),
            "mo_alerts": len(report.get("mo_notifications") or []),
        }


def _add(a, b):
    return None if a is None and b is None else round((a or 0) + (b or 0), 1)


def _json_default(o):
    if isinstance(o, pd.Timestamp):
        return o.isoformat()
    try:
        return o.item()  # numpy scalars
    except AttributeError:
        return str(o)


def render_html(share: dict) -> str:
    """The page a doctor opens: one screen, printable."""
    s, rep = share["summary"], share["report"]
    user = rep.get("user") or {}
    e = html.escape

    def stat(label, value, unit="", target=""):
        v = "—" if value is None else f"{value}{unit}"
        return f'<div class="stat"><div class="l">{e(label)}</div><div class="v">{e(v)}</div><div class="t">{e(target)}</div></div>'

    hour = tr("{}h", "{}:00")
    hours = "".join(
        f'<tr><td>{hour.format(h["hour"])}</td><td>{h["p5"]}</td><td>{h["p25"]}</td><td><b>{h["median"]}</b></td><td>{h["p75"]}</td><td>{h["p95"]}</td></tr>'
        for h in rep.get("hourly_profile") or [])
    meals = "".join(
        f'<tr><td>{e(str(m["ts"])[:16].replace("T", " "))}</td><td>{e(m.get("label") or "")}</td><td>{e(m.get("description") or "")}</td>'
        f'<td>{"" if m.get("carbs") is None else round(m["carbs"])}</td><td>{m.get("glucose_at_meal_mgdl") or ""}</td><td>{m.get("peak_mgdl") or ""}</td></tr>'
        for m in reversed(share.get("meals") or []))
    alerts = "".join(
        f'<li>{e(str(n["ts"])[:16].replace("T", " "))} · <b>{e(n["title"])}</b> · {e(n["message"])}</li>'
        for n in (rep.get("mo_notifications") or [])[:20])
    pct = tr(" %", "%")
    shared_at = e(share["shared_at"][:16].replace("T", tr(" à ", " at ")))
    return f"""<!doctype html><html lang="{lang()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{tr("Dossier glycémie", "Glucose record")} · {e(user.get("name") or "")}</title>
<style>
body{{font:15px/1.45 -apple-system,system-ui,sans-serif;color:#22222e;margin:0;background:#f6f5fb}}
main{{max-width:900px;margin:0 auto;padding:28px 20px 60px}}
h1{{font-size:24px;margin:0 0 4px}} h2{{font-size:17px;margin:28px 0 10px}}
.sub{{color:#6b6e85}} .grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}}
.stat{{background:#fff;border:1px solid #eceef5;border-radius:14px;padding:12px 14px}}
.l{{color:#6b6e85;font-size:13px}} .v{{font-size:24px;font-weight:800}} .t{{color:#8a8da8;font-size:12px}}
table{{width:100%;border-collapse:collapse;background:#fff;border-radius:12px;overflow:hidden}}
td,th{{padding:7px 10px;border-bottom:1px solid #f0f0f6;text-align:left;font-size:14px}} th{{background:#f1f1fe}}
ul{{padding-left:18px}} footer{{margin-top:30px;color:#8a8da8;font-size:13px}}
@media print{{body{{background:#fff}} .stat,table{{border:1px solid #ddd}}}}
</style></head><body><main>
<h1>{tr("Dossier glycémie partagé avec l’équipe médicale Alan", "Glucose record shared with the Alan medical team")}</h1>
<div class="sub">{e(user.get("name") or "")} · {e(user.get("diabetes_type") or "")} · {tr(f'{share["days"]} derniers jours · partagé le', f'last {share["days"]} days · shared on')} {shared_at}</div>
<h2>{tr("Synthèse (consensus international sur le temps dans la cible)", "Summary (international consensus on time in range)")}</h2>
<div class="grid">
{stat(tr("Temps dans la cible 70-180", "Time in range 70-180"), s["in_range_pct"], pct, tr("objectif > 70 %", "target > 70%"))}
{stat(tr("Sous 70 mg/dL", "Below 70 mg/dL"), s["below_70_pct"], pct, tr("objectif < 4 %", "target < 4%"))}
{stat(tr("Au-dessus de 180", "Above 180"), s["above_180_pct"], pct, tr("objectif < 25 %", "target < 25%"))}
{stat(tr("Glycémie moyenne", "Mean glucose"), s["mean_mgdl"], " mg/dL")}
{stat(tr("GMI (HbA1c estimée)", "GMI (estimated HbA1c)"), s["gmi_pct"], pct)}
{stat(tr("Variabilité (CV)", "Variability (CV)"), s["cv_pct"], pct, tr("objectif ≤ 36 %", "target ≤ 36%"))}
{stat(tr("Hypos (< 70)", "Lows (< 70)"), s["lows"], "", tr(f"dont {s['severe_lows'] or 0} sous 54", f"incl. {s['severe_lows'] or 0} below 54"))}
{stat(tr("Capteur porté", "Sensor worn"), s["sensor_coverage_pct"], pct, tr("idéal > 70 %", "ideal > 70%"))}
</div>
<h2>{tr("Profil par heure", "Hourly profile")} (mg/dL, percentiles 5 · 25 · 50 · 75 · 95)</h2>
<table><tr><th>{tr("Heure", "Hour")}</th><th>P5</th><th>P25</th><th>{tr("Médiane", "Median")}</th><th>P75</th><th>P95</th></tr>{hours or tr('<tr><td colspan=6>Pas assez de données</td></tr>', '<tr><td colspan=6>Not enough data</td></tr>')}</table>
<h2>{tr("Repas", "Meals")} ({s["meals"]})</h2>
<table><tr>{tr("<th>Quand</th><th>Repas</th><th>Description</th><th>Glucides (g)</th><th>Avant</th><th>Pic 3 h</th>", "<th>When</th><th>Meal</th><th>Description</th><th>Carbs (g)</th><th>Before</th><th>3 h peak</th>")}</tr>{meals or tr('<tr><td colspan=6>Aucun repas noté</td></tr>', '<tr><td colspan=6>No meals logged</td></tr>')}</table>
<h2>{tr("Alertes envoyées par Mo", "Alerts sent by Mo")} ({s["mo_alerts"]})</h2>
<ul>{alerts or tr('<li>Aucune alerte</li>', '<li>No alerts</li>')}</ul>
<footer>{e(rep.get("disclaimer") or "")} {tr("Données partagées avec le consentement explicite de la personne.", "Data shared with the person’s explicit consent.")}</footer>
</main></body></html>"""
