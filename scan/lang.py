"""Tiny language handling for scan/ (standalone: no dependency on the backend).
French is the default; English when `Accept-Language` starts with "en"."""


def parse(accept_language: str | None) -> str:
    return "en" if (accept_language or "").strip().lower().startswith("en") else "fr"
