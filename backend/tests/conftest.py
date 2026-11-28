from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from glyco.config import Settings
from glyco.model import Forecaster

MODELS = Path(__file__).resolve().parents[1] / "models"


@pytest.fixture(scope="session")
def forecaster():
    if not (MODELS / "glyco_models.joblib").exists():
        pytest.skip("models/ missing: run `uv run --extra train python train.py` first")
    return Forecaster(MODELS)


def make_series(start="2026-11-27 00:00", hours=30, base=130.0, amp=40.0, seed=0, step="5min") -> pd.Series:
    rng = np.random.default_rng(seed)
    idx = pd.date_range(start, periods=int(hours * 60 / int(step.rstrip("min"))), freq=step)
    t = np.arange(len(idx))
    g = base + amp * np.sin(t / 40) + rng.normal(0, 3, len(idx))
    return pd.Series(g, index=idx, name="glucose")


@pytest.fixture
def settings(tmp_path):
    s = Settings()
    s.db_path = tmp_path / "test.db"
    s.friend_csv = tmp_path / "missing.csv"
    return s
