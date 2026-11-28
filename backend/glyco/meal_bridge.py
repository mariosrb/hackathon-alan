"""Bridge to the meal photo feature in <repo>/meal (its own package, maintained separately).

meal/ reads MEAL_LLM / MEAL_MODEL / MEAL_LOG when it is imported, so the .env files are loaded first.
Import meal/ only through this module.
"""
import sys

from .config import REPO_DIR, load_env_files

load_env_files()
if str(REPO_DIR) not in sys.path:
    sys.path.append(str(REPO_DIR))

import meal.api as meal_api  # noqa: E402
from meal import vision as meal_vision  # noqa: E402
from meal.service import MealNotFound  # noqa: E402

__all__ = ["meal_api", "meal_vision", "MealNotFound"]
