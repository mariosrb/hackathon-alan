"""Ask Claude for a structured answer (a pydantic model), from any backend feature.

Two ways to reach Claude, picked automatically:
- the Anthropic API when ANTHROPIC_API_KEY (or ANTHROPIC_AUTH_TOKEN + ANTHROPIC_BASE_URL, Qovery gateway) is set;
- otherwise the Claude Agent SDK, which runs the local Claude Code CLI with its own login (`claude` once).
GLYCO_LLM=api|agent_sdk forces one. GLYCO_LLM_MODEL picks the model.
"""
from __future__ import annotations

import asyncio
import os
import tempfile
from typing import TypeVar

from pydantic import BaseModel

T = TypeVar("T", bound=BaseModel)

DIRECT_MODEL = "claude-sonnet-5-5"
GATEWAY_MODEL = "claude-sonnet"  # model name on the Qovery gateway


class LLMUnavailable(Exception):
    """Claude could not be reached or did not answer; callers fall back to rule-based text."""


def backend() -> str:
    forced = os.getenv("GLYCO_LLM")
    if forced in ("api", "agent_sdk"):
        return forced
    return "api" if os.getenv("ANTHROPIC_API_KEY") or os.getenv("ANTHROPIC_AUTH_TOKEN") else "agent_sdk"


def model() -> str:
    if os.getenv("GLYCO_LLM_MODEL"):
        return os.environ["GLYCO_LLM_MODEL"]
    return GATEWAY_MODEL if backend() == "api" and os.getenv("ANTHROPIC_BASE_URL") else DIRECT_MODEL


def ask(system: str, user: str, schema: type[T], effort: str = "low") -> T:
    if backend() == "api":
        return _ask_api(system, user, schema, effort)
    return asyncio.run(_ask_agent_sdk(system, user, schema, effort))


def _ask_api(system: str, user: str, schema: type[T], effort: str) -> T:
    import anthropic

    try:
        response = anthropic.Anthropic().messages.parse(
            model=model(), max_tokens=4000, system=system, output_config={"effort": effort},
            messages=[{"role": "user", "content": user}], output_format=schema,
        )
    except (anthropic.APIError, TypeError) as e:  # TypeError: no credentials
        raise LLMUnavailable(str(e)) from e
    if response.stop_reason == "refusal" or response.parsed_output is None:
        raise LLMUnavailable("no answer")
    return response.parsed_output


async def _ask_agent_sdk(system: str, user: str, schema: type[T], effort: str) -> T:
    """One isolated turn: no tools, no MCP servers, no user settings, nothing saved to disk."""
    try:
        from anthropic.lib._parse._transform import to_json_output_format
        from claude_agent_sdk import ClaudeAgentOptions, ClaudeSDKError, ResultMessage, query
    except ImportError as e:
        raise LLMUnavailable("claude-agent-sdk missing") from e

    options = ClaudeAgentOptions(
        system_prompt=system, model=model(), effort=effort, tools=[], setting_sources=[], mcp_servers={},
        strict_mcp_config=True, max_turns=3, output_format=to_json_output_format(schema),
        cwd=tempfile.gettempdir(), extra_args={"no-session-persistence": None},
    )
    result = None
    try:
        async for message in query(prompt=user, options=options):  # read to the end: cleanup needs it
            if isinstance(message, ResultMessage):
                result = message
    except (ClaudeSDKError, OSError) as e:
        raise LLMUnavailable(str(e)) from e
    if result is None or result.is_error or result.structured_output is None:
        raise LLMUnavailable("no answer")
    return schema.model_validate(result.structured_output)
