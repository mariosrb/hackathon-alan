"""Bridge to the meal photo feature in <repo>/meal (its own package, maintained separately).

meal/ reads MEAL_LLM / MEAL_MODEL / MEAL_LOG when it is imported, so the .env files are loaded first.
Import meal/ only through this module.
"""
import os
import sys

from .config import REPO_DIR, load_env_files

load_env_files()
# With the Qovery gateway in .env (ANTHROPIC_BASE_URL + token), Claude Code goes through it too, and the
# gateway only serves its own model names: meal/'s default (claude-opus-5-5) is refused with a 403.
# Use the gateway's model unless MEAL_MODEL is set explicitly.
if os.getenv("ANTHROPIC_BASE_URL") and not os.getenv("MEAL_MODEL"):
    os.environ["MEAL_MODEL"] = os.getenv("MO_MODEL") or "claude-sonnet"
if str(REPO_DIR) not in sys.path:
    sys.path.append(str(REPO_DIR))

import meal.api as meal_api  # noqa: E402
from meal import vision as meal_vision  # noqa: E402
from meal.service import MealNotFound  # noqa: E402

__all__ = ["meal_api", "meal_vision", "MealNotFound"]
