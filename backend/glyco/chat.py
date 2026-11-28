"""Mo's chat: Claude answers the person with live data from this backend.

Each turn: the current status (home screen state) is pasted in front of the last user message, and
Claude can call tools for the rest (glucose history, meals, notifications, report, logging a meal).
Tools call the service directly, so they return exactly what the matching GET routes return.

Claude is reached through the Anthropic SDK, configured by env (repo-root .env is loaded by config):
- Qovery gateway (hackathon): ANTHROPIC_BASE_URL + ANTHROPIC_AUTH_TOKEN, MO_MODEL=claude-sonnet
- Anthropic API: ANTHROPIC_API_KEY, MO_MODEL defaults to claude-sonnet-5-5
"""
from __future__ import annotations

import asyncio
import json
import logging
import os
import tempfile
from pathlib import Path
from typing import Callable, Literal

import anthropic
import pandas as pd

from .http import clean
from .i18n import lang, tr
from .service import GlycoService

log = logging.getLogger(__name__)

PROMPT_PATH = Path(__file__).parent / "prompts" / "mo_chat.md"
PROMPT_EN_PATH = Path(__file__).parent / "prompts" / "mo_chat_en.md"  # Accept-Language: en
GATEWAY_MODEL = "claude-sonnet"
DIRECT_API_MODEL = "claude-sonnet-5-5"
MAX_TOKENS = 2000
MAX_TOOL_ROUNDS = 6
MAX_HISTORY_MESSAGES = 30
# Opening line the app shows before the person types: the API needs a user turn first
APP_OPENED = "(La personne ouvre l'onglet Mo.)"
APP_OPENED_EN = "(The person opens the Mo tab.)"

Role = Literal["me", "mo"]


class ChatUnavailable(Exception):
    """Claude could not be reached or answered with an error."""


TOOLS: list[dict] = [
    {
        "name": "get_glucose",
        "description": "Mesures de glycémie (mg/dL, heure locale) des dernières `hours` heures. Pour parler de la courbe passée.",
        "input_schema": {"type": "object", "properties": {"hours": {"type": "number", "description": "Fenêtre en heures, défaut 12"}}},
    },
    {
        "name": "get_meals",
        "description": "Repas des dernières `hours` heures avec glucides, glycémie au repas, pic prévu et pic réel.",
        "input_schema": {"type": "object", "properties": {"hours": {"type": "number", "description": "Fenêtre en heures, défaut 24"}}},
    },
    {
        "name": "get_notifications",
        "description": "Notifications que Mo a déjà envoyées sur les dernières `hours` heures.",
        "input_schema": {"type": "object", "properties": {"hours": {"type": "number", "description": "Fenêtre en heures, défaut 24"}}},
    },
    {
        "name": "get_report",
        "description": "Bilan sur `days` jours (temps dans la cible, épisodes d'hypo/hyper, habitudes). Pour le résumé médecin ou « comment ça s'est passé cette semaine ».",
        "input_schema": {"type": "object", "properties": {"days": {"type": "integer", "description": "Nombre de jours, défaut 14"}}},
    },
    {
        "name": "log_meal",
        "description": "Enregistre un repas. Uniquement après un « oui » explicite de la personne à ta proposition. Renvoie la prévision mise à jour.",
        "input_schema": {
            "type": "object",
            "properties": {
                "carbs_g": {"type": "number", "description": "Glucides estimés en grammes"},
                "description": {"type": "string", "description": "Description courte en français, ex. « assiette de pâtes bolognaise »"},
                "insulin_u": {"type": "number", "description": "Insuline prise, seulement si la personne l'a dit"},
            },
            "required": ["carbs_g", "description"],
        },
    },
]

# Same tools, described in English for the English prompt (names and schemas unchanged).
TOOLS_EN: list[dict] = [
    {
        "name": "get_glucose",
        "description": "Glucose readings (mg/dL, local time) over the last `hours` hours. To talk about the past curve.",
        "input_schema": {"type": "object", "properties": {"hours": {"type": "number", "description": "Window in hours, default 12"}}},
    },
    {
        "name": "get_meals",
        "description": "Meals over the last `hours` hours with carbs, glucose at the meal, predicted peak and real peak.",
        "input_schema": {"type": "object", "properties": {"hours": {"type": "number", "description": "Window in hours, default 24"}}},
    },
    {
        "name": "get_notifications",
        "description": "Notifications Mo has already sent over the last `hours` hours.",
        "input_schema": {"type": "object", "properties": {"hours": {"type": "number", "description": "Window in hours, default 24"}}},
    },
    {
        "name": "get_report",
        "description": "Summary over `days` days (time in range, low/high episodes, habits). For the doctor summary or \"how did this week go\".",
        "input_schema": {"type": "object", "properties": {"days": {"type": "integer", "description": "Number of days, default 14"}}},
    },
    {
        "name": "log_meal",
        "description": "Logs a meal. Only after an explicit \"yes\" from the person to your suggestion. Returns the updated forecast.",
        "input_schema": {
            "type": "object",
            "properties": {
                "carbs_g": {"type": "number", "description": "Estimated carbs in grams"},
                "description": {"type": "string", "description": "Short description in English, e.g. \"plate of spaghetti bolognese\""},
                "insulin_u": {"type": "number", "description": "Insulin taken, only if the person said so"},
            },
            "required": ["carbs_g", "description"],
        },
    },
]


def _model(client_uses_gateway: bool) -> str:
    return os.environ.get("MO_MODEL") or (GATEWAY_MODEL if client_uses_gateway else DIRECT_API_MODEL)


class MoChat:
    def __init__(self, service: GlycoService, client: anthropic.Anthropic | None = None):
        self.service = service
        self.client = client or anthropic.Anthropic()
        self.model = _model(bool(os.environ.get("ANTHROPIC_BASE_URL")))
        self.system = [{"type": "text", "text": PROMPT_PATH.read_text(), "cache_control": {"type": "ephemeral"}}]
        self.system_en = [{"type": "text", "text": PROMPT_EN_PATH.read_text(), "cache_control": {"type": "ephemeral"}}]

    # --- tools ---------------------------------------------------------------------------------

    def _tool_handlers(self, user_id: str) -> dict[str, Callable[[dict], object]]:
        svc = self.service

        def glucose(args: dict):
            now = svc.now_for(user_id)
            s = svc.storage.get_readings(user_id, now - pd.Timedelta(hours=float(args.get("hours", 12))), now)
            return {"now": now.isoformat(), "readings": [{"time": t.isoformat(), "glucose_mgdl": round(g)} for t, g in s.items()]}

        def notifications(args: dict):
            now = svc.now_for(user_id)
            return svc.storage.get_events(user_id, now - pd.Timedelta(hours=float(args.get("hours", 24))))

        def log_meal(args: dict):
            return svc.add_meal(user_id, float(args["carbs_g"]), args.get("insulin_u"), args.get("description"), None)

        return {
            "get_glucose": glucose,
            "get_meals": lambda a: svc.meal_outcomes(user_id, float(a.get("hours", 24))),
            "get_notifications": notifications,
            "get_report": lambda a: svc.report(user_id, int(a.get("days", 14))),
            "log_meal": log_meal,
        }

    def _run_tool(self, handlers: dict, block) -> dict:
        handler = handlers.get(block.name)
        if handler is None:
            return {"type": "tool_result", "tool_use_id": block.id, "is_error": True,
                    "content": tr(f"Outil inconnu : {block.name}", f"Unknown tool: {block.name}")}
        try:
            out = clean(handler(block.input or {}))
            return {"type": "tool_result", "tool_use_id": block.id, "content": json.dumps(out, ensure_ascii=False)}
        except Exception as e:  # the model gets the error and can tell the person; the chat keeps going
            log.exception("chat tool %s failed", block.name)
            return {"type": "tool_result", "tool_use_id": block.id, "content": tr(f"Erreur : {e}", f"Error: {e}"),
                    "is_error": True}

    # --- conversation --------------------------------------------------------------------------

    def _to_api_messages(self, user_id: str, history: list[dict], first_name: str | None = None) -> list[dict]:
        msgs: list[dict] = []
        for m in history[-MAX_HISTORY_MESSAGES:]:
            role = "user" if m["from"] == "me" else "assistant"
            text = (m.get("text") or "").strip()
            if not text:
                continue
            if msgs and msgs[-1]["role"] == role:  # API needs alternating roles
                msgs[-1]["content"][0]["text"] += "\n" + text
            else:
                msgs.append({"role": role, "content": [{"type": "text", "text": text}]})
        if not msgs or msgs[-1]["role"] != "user":
            raise ValueError(tr("Le dernier message doit venir de la personne.", "The last message must come from the person."))
        if msgs[0]["role"] == "assistant":
            msgs.insert(0, {"role": "user", "content": [{"type": "text", "text": tr(APP_OPENED, APP_OPENED_EN)}]})

        status = clean(self.service.status(user_id))
        if first_name:
            status[tr("prenom", "first_name")] = first_name
        state = json.dumps(status, ensure_ascii=False)
        tag = tr("etat_actuel", "current_state")  # the block the prompt refers to
        msgs[-1]["content"].insert(0, {"type": "text", "text": f"<{tag}>\n{state}\n</{tag}>"})
        return msgs

    @staticmethod
    def _bubbles(text: str) -> list[str]:
        """Mo writes several short chat bubbles separated by blank lines (like the real Mo)."""
        return [b.strip() for b in text.split("\n\n") if b.strip()] or [text]

    def _answer(self, text: str, used: list[str]) -> dict:
        bubbles = self._bubbles(text)
        return {"reply": "\n\n".join(bubbles), "bubbles": bubbles, "tools_used": used}

    def reply(self, user_id: str, history: list[dict], first_name: str | None = None) -> dict:
        self.service.user(user_id)  # 404 before calling Claude
        if not (os.getenv("ANTHROPIC_API_KEY") or os.getenv("ANTHROPIC_AUTH_TOKEN")) or os.getenv("GLYCO_LLM") == "agent_sdk":
            return asyncio.run(self._reply_agent_sdk(user_id, history, first_name))
        messages = self._to_api_messages(user_id, history, first_name)
        handlers = self._tool_handlers(user_id)
        used: list[str] = []
        system, tools = (self.system_en, TOOLS_EN) if lang() == "en" else (self.system, TOOLS)

        for _ in range(MAX_TOOL_ROUNDS):
            try:
                resp = self.client.messages.create(model=self.model, max_tokens=MAX_TOKENS, system=system,
                                                   tools=tools, messages=messages)
            except anthropic.APIConnectionError as e:
                raise ChatUnavailable(tr("Je n'arrive pas à joindre mon cerveau (Claude) pour l'instant.",
                                         "I can't reach my brain (Claude) right now.")) from e
            except anthropic.APIStatusError as e:
                log.error("Claude API error %s: %s", e.status_code, e.message)
                raise ChatUnavailable(tr(f"Claude a répondu une erreur ({e.status_code}).",
                                         f"Claude answered with an error ({e.status_code}).")) from e
            except TypeError as e:  # no ANTHROPIC_API_KEY / ANTHROPIC_AUTH_TOKEN: the SDK fails before sending
                if "authentication" not in str(e):
                    raise
                log.error("Mo chat: no Claude credentials (ANTHROPIC_API_KEY or ANTHROPIC_AUTH_TOKEN in .env)")
                raise ChatUnavailable(tr("Je n'ai pas encore accès à Claude sur ce serveur (clé manquante dans .env).",
                                         "I don't have access to Claude on this server yet (key missing in .env).")) from e

            if resp.stop_reason != "tool_use":
                text = "".join(b.text for b in resp.content if b.type == "text").strip()
                if resp.stop_reason == "refusal" or not text:
                    text = tr("Je préfère ne pas répondre à ça.\n\nTu veux que je te mette en lien avec un médecin ?",
                              "I'd rather not answer that.\n\nWould you like me to put you in touch with a doctor?")
                return self._answer(text, used)

            messages.append({"role": "assistant", "content": resp.content})
            calls = [b for b in resp.content if b.type == "tool_use"]
            used += [b.name for b in calls]
            messages.append({"role": "user", "content": [self._run_tool(handlers, b) for b in calls]})

        return self._answer(tr("Je me suis un peu perdu dans tes données.\n\nTu peux reformuler ta question ?",
                               "I got a little lost in your data.\n\nCould you rephrase your question?"), used)

    # --- Claude Agent SDK (local Claude Code login, no API key) -------------------------------------

    async def _reply_agent_sdk(self, user_id: str, history: list[dict], first_name: str | None) -> dict:
        """Same conversation through the local Claude Code CLI; the tools run in-process as an MCP server."""
        from claude_agent_sdk import (AssistantMessage, ClaudeAgentOptions, ClaudeSDKClient, ClaudeSDKError,
                                      ResultMessage, ToolUseBlock, create_sdk_mcp_server, tool)

        msgs = self._to_api_messages(user_id, history, first_name)
        me, mo = tr("La personne", "The person"), "Mo"
        lines = []
        for m in msgs:
            text = "\n".join(c["text"] for c in m["content"] if c.get("type") == "text")
            lines.append(f"{me if m['role'] == 'user' else mo}: {text}")
        prompt = (tr("Conversation jusqu'ici. Réponds au dernier message de la personne, en tant que Mo.",
                     "Conversation so far. Answer the person's last message, as Mo.") + "\n\n" + "\n\n".join(lines))

        handlers = self._tool_handlers(user_id)
        defs = TOOLS_EN if lang() == "en" else TOOLS
        used: list[str] = []

        def make(d: dict):
            async def run(args: dict):
                try:
                    out = clean(handlers[d["name"]](args or {}))
                    return {"content": [{"type": "text", "text": json.dumps(out, ensure_ascii=False)}]}
                except Exception as e:
                    log.exception("chat tool %s failed", d["name"])
                    return {"content": [{"type": "text", "text": f"Error: {e}"}], "is_error": True}
            return tool(d["name"], d["description"], d["input_schema"])(run)

        server = create_sdk_mcp_server(name="mo", version="1.0.0", tools=[make(d) for d in defs])
        system = (self.system_en if lang() == "en" else self.system)[0]["text"]
        options = ClaudeAgentOptions(
            system_prompt=system, model=os.getenv("MO_MODEL") or DIRECT_API_MODEL, tools=[], setting_sources=[],
            mcp_servers={"mo": server}, strict_mcp_config=True, max_turns=MAX_TOOL_ROUNDS + 1,
            allowed_tools=[f"mcp__mo__{d['name']}" for d in defs], permission_mode="bypassPermissions",
            cwd=tempfile.gettempdir(), extra_args={"no-session-persistence": None},
        )
        result = None
        try:
            async with ClaudeSDKClient(options=options) as client:
                await client.query(prompt)
                async for message in client.receive_response():
                    if isinstance(message, AssistantMessage):
                        used += [b.name.removeprefix("mcp__mo__") for b in message.content if isinstance(b, ToolUseBlock)]
                    elif isinstance(message, ResultMessage):
                        result = message
        except (ClaudeSDKError, OSError) as e:
            log.error("Mo chat (agent SDK): %s", e)
            raise ChatUnavailable(tr("Je n'arrive pas à joindre mon cerveau (Claude) pour l'instant.",
                                     "I can't reach my brain (Claude) right now.")) from e
        text = (result.result or "").strip() if result and not result.is_error else ""
        if not text:
            raise ChatUnavailable(tr("Claude n'a pas répondu.", "Claude didn't answer."))
        return self._answer(text, used)
