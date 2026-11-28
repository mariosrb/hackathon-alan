"""Language of a request, for meal/ used on its own (the main backend has its own, in glyco/i18n.py).

French is the default; English when the app sends `Accept-Language: en` (or en-GB, ...).
Routes take `lang: str = Depends(request_lang)` and pass it down: no global state, so it also
works in the thread pool that runs plain `def` routes.
"""
from typing import Optional

from fastapi import Header

DEFAULT = "fr"


def parse(accept_language: Optional[str]) -> str:
    """'en', 'en-GB,en;q=0.9' -> 'en'; anything else (fr, fr-FR, empty) -> 'fr'."""
    return "en" if (accept_language or "").strip().lower().startswith("en") else DEFAULT


def request_lang(accept_language: Optional[str] = Header(default=None)) -> str:
    """FastAPI dependency: the language of the current request."""
    return parse(accept_language)


def pick(lang: str, fr: str, en: Optional[str]) -> str:
    """The English text when asked for and available, else the French one."""
    return en if lang == "en" and en else fr


class Bilingual(Exception):
    """Base of the errors shown to the person: the message exists in both languages."""

    def __init__(self, fr: str, en: str):
        super().__init__(fr)
        self.fr, self.en = fr, en

    def text(self, lang: str) -> str:
        return pick(lang, self.fr, self.en)
