"""Local CLI to chat with "Mo" (Claude Sonnet 5.5) using live glucose from scripts/libre/out/.

Persona comes from the system prompt block in docs/mo-persona.md (single source of truth).
Fresh glucose context is appended as a mid-conversation system message each turn, so the
cached persona prefix stays stable.

Usage: python scripts/mo/chat.py      (needs ANTHROPIC_API_KEY in env or .env)
"""

from __future__ import annotations

import json
import os
import re
import sys
from datetime import datetime
from pathlib import Path

import anthropic

ROOT = Path(__file__).resolve().parents[2]
PERSONA_FILE = ROOT / "docs" / "mo-persona.md"
GLUCOSE_DIR = ROOT / "scripts" / "libre" / "out"

MODEL = "claude-sonnet-5-5"
MAX_TOKENS = 4000
HISTORY_POINTS = 8
TREND_LABELS = {1: "↓↓ chute rapide", 2: "↓ baisse", 3: "→ stable", 4: "↑ hausse", 5: "↑↑ hausse rapide"}
LIBRE_TIME_FORMAT = "%m/%d/%Y %I:%M:%S %p"


def load_env_file() -> None:
    env_path = ROOT / ".env"
    if not env_path.exists():
        return
    for line in env_path.read_text().splitlines():
        if "=" not in line or line.lstrip().startswith("#"):
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip("'\""))


def load_persona() -> str:
    text = PERSONA_FILE.read_text()
    match = re.search(r"## System prompt.*?```\n(.*?)```", text, re.DOTALL)
    if not match:
        sys.exit(f"System prompt block not found in {PERSONA_FILE}")
    return match.group(1).strip()


def format_time(raw: str) -> str:
    try:
        return datetime.strptime(raw, LIBRE_TIME_FORMAT).strftime("%H:%M")
    except ValueError:
        return raw


def glucose_context() -> str:
    files = sorted(GLUCOSE_DIR.glob("graph-*.json"))
    if not files:
        return "Contexte glycémie : aucune donnée disponible pour le moment."

    data = json.loads(files[-1].read_text()).get("data", {})
    conn = data.get("connection", {})
    current = conn.get("glucoseMeasurement", {})
    trend = TREND_LABELS.get(current.get("TrendArrow"), "inconnue")
    history = [
        f"{format_time(p['Timestamp'])}: {p['ValueInMgPerDl']}"
        for p in data.get("graphData", [])[-HISTORY_POINTS:]
    ]

    return (
        "Contexte glycémie (données capteur, mg/dL) :\n"
        f"- Actuelle : {current.get('ValueInMgPerDl', '?')} à {format_time(current.get('Timestamp', '?'))}, "
        f"tendance {trend}\n"
        f"- Cible : {conn.get('targetLow', 70)}–{conn.get('targetHigh', 180)}\n"
        f"- Historique récent : {', '.join(history) or 'pas encore d’historique'}"
    )


def ask_mo(client: anthropic.Anthropic, persona: str, history: list[dict]) -> str:
    # Server-side fallback reroutes the request if Sonnet's safety classifier refuses it
    with client.beta.messages.stream(
        model=MODEL,
        max_tokens=MAX_TOKENS,
        system=[{"type": "text", "text": persona, "cache_control": {"type": "ephemeral"}}],
        messages=history,
        output_config={"effort": "low"},
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
    ) as stream:
        for text in stream.text_stream:
            print(text, end="", flush=True)
        final = stream.get_final_message()
    print()

    if final.stop_reason == "refusal":
        return "Je ne peux pas répondre à ça. Tu veux que je te mette en lien avec un médecin ?"
    return "".join(block.text for block in final.content if block.type == "text")


def main() -> None:
    load_env_file()
    client = anthropic.Anthropic()
    persona = load_persona()
    history: list[dict] = []

    print("Mo est là. (Ctrl+C pour quitter)\n")
    while True:
        try:
            user_text = input("toi > ").strip()
        except (KeyboardInterrupt, EOFError):
            print()
            return
        if not user_text:
            continue

        history.append({"role": "user", "content": user_text})
        history.append({"role": "system", "content": glucose_context()})
        print("Mo  > ", end="", flush=True)
        try:
            reply = ask_mo(client, persona, history)
        except anthropic.RateLimitError:
            print("\n[rate limit — réessaie dans quelques secondes]")
            history.pop()
            history.pop()
            continue
        except anthropic.APIStatusError as err:
            print(f"\n[erreur API {err.status_code}: {err.message}]")
            history.pop()
            history.pop()
            continue
        except anthropic.APIConnectionError:
            print("\n[pas de connexion à l’API]")
            history.pop()
            history.pop()
            continue
        history.append({"role": "assistant", "content": reply})


if __name__ == "__main__":
    main()
