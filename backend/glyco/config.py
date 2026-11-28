"""Settings, read from environment variables (and backend/.env if present)."""
from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_DIR = BACKEND_DIR.parent


def load_env_files() -> None:
    """backend/.env first, then the repo-root .env / .env.local used by scripts/libre/fetch.sh (LLU_*).
    Variables already set in the environment win."""
    for path in (BACKEND_DIR / ".env", BACKEND_DIR / ".env.local", REPO_DIR / ".env", REPO_DIR / ".env.local"):
        load_dotenv(path)


def _list(value: str) -> list[str]:
    return [v.strip() for v in value.split(",") if v.strip()]


@dataclass
class Settings:
    db_path: Path = BACKEND_DIR / "glyco.db"
    model_dir: Path = BACKEND_DIR / "models"
    timezone: str = "Europe/Paris"
    poll_seconds: int = 60
    # LibreLinkUp follower account (the person wearing the sensor shares with this account)
    llu_email: str | None = None
    llu_password: str | None = None
    llu_region: str = "EU"  # the API redirects to the account's region (France: FR)
    llu_version: str = "4.16.0"  # app version sent to Abbott; raise it if login returns status 920
    llu_user_id: str = "me"
    llu_user_name: str = "Moi"
    llu_diabetes_type: str = "unknown"  # T1D, T2D, prediabetes, none, unknown
    llu_patient_index: int = 0
    # Mo
    max_messages_per_day: int = 3
    hypo_threshold: float = 0.5
    high_threshold: float = 0.5
    # Demo replay data
    friend_csv: Path = REPO_DIR / "data/private/cgm_from_pdf.csv"
    demo_dir: Path = BACKEND_DIR / "demo_data"
    demo_autostart: str | None = None  # e.g. "hupa:hypo" starts a replay for user "demo" at boot
    cors_origins: list[str] = field(default_factory=lambda: ["*"])

    @classmethod
    def from_env(cls) -> "Settings":
        load_env_files()
        e = os.environ.get

        def llu(name: str, default=None):  # LLU_EMAIL (scripts/libre) or LIBRELINKUP_EMAIL
            return e(f"LLU_{name}") or e(f"LIBRELINKUP_{name}") or default

        s = cls()
        s.db_path = Path(e("GLYCO_DB_PATH", s.db_path))
        s.model_dir = Path(e("GLYCO_MODEL_DIR", s.model_dir))
        s.timezone = e("GLYCO_TZ", s.timezone)
        s.poll_seconds = int(llu("POLL_SECONDS", s.poll_seconds))
        s.llu_email = llu("EMAIL")
        s.llu_password = llu("PASSWORD")
        s.llu_region = llu("REGION", s.llu_region)
        s.llu_version = llu("VERSION", s.llu_version)
        s.llu_user_id = llu("USER_ID", s.llu_user_id)
        s.llu_user_name = llu("USER_NAME", s.llu_user_name)
        s.llu_diabetes_type = llu("DIABETES_TYPE", s.llu_diabetes_type)
        s.llu_patient_index = int(llu("PATIENT_INDEX", s.llu_patient_index))
        s.max_messages_per_day = int(e("GLYCO_MAX_MESSAGES_PER_DAY", s.max_messages_per_day))
        s.hypo_threshold = float(e("GLYCO_HYPO_THRESHOLD", s.hypo_threshold))
        s.high_threshold = float(e("GLYCO_HIGH_THRESHOLD", s.high_threshold))
        s.friend_csv = Path(e("GLYCO_FRIEND_CSV", s.friend_csv))
        s.demo_autostart = e("GLYCO_DEMO_AUTOSTART") or None
        s.cors_origins = _list(e("GLYCO_CORS_ORIGINS", "*"))
        return s

    @property
    def librelinkup_configured(self) -> bool:
        return bool(self.llu_email and self.llu_password)
