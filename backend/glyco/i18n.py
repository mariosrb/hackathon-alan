"""Language of the current request: French by default, English when the app sends `Accept-Language: en`.

Every user-facing text is written as `tr("<French>", "<English>")` and evaluated at request time.
Code that runs outside a request (background loops) gets French, the default; texts that are stored
(Mo's notifications, doctor messages) keep both versions so they can be read back in either language.
"""
from __future__ import annotations

from contextvars import ContextVar

LANGS = ("fr", "en")
DEFAULT = "fr"

current_lang: ContextVar[str] = ContextVar("current_lang", default=DEFAULT)


def lang() -> str:
    return current_lang.get()


def tr(fr: str, en: str) -> str:
    """The French or the English text, for the current request's language."""
    return en if current_lang.get() == "en" else fr


def parse(accept_language: str | None) -> str:
    """'en', 'en-GB,en;q=0.9' -> 'en'; anything else (fr, fr-FR, empty) -> 'fr'."""
    return "en" if (accept_language or "").strip().lower().startswith("en") else DEFAULT


class LanguageMiddleware:
    """ASGI middleware: sets current_lang from the Accept-Language header for the whole request
    (route, dependencies, exception handlers, and the thread pool that runs plain `def` routes)."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        header = dict(scope.get("headers") or []).get(b"accept-language", b"").decode("latin-1")
        token = current_lang.set(parse(header))
        try:
            await self.app(scope, receive, send)
        finally:
            current_lang.reset(token)
