"""Scan tab: barcode -> green / yellow / red for blood glucose. Logic in <repo>/scan (own package)."""
import sys

from ..config import REPO_DIR

if str(REPO_DIR) not in sys.path:
    sys.path.append(str(REPO_DIR))

from scan.api import router  # noqa: E402  /products/{barcode}

__all__ = ["router"]
