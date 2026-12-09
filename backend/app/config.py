"""Settings read from the environment at call time, so tests can change them."""

from __future__ import annotations

import os
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_DB_PATH = REPO_ROOT / "data" / "accountable.db"
APP_VERSION = "0.1.0"


def db_path() -> Path:
    raw = os.environ.get("ACCOUNTABLE_DB_PATH")
    path = Path(raw) if raw else DEFAULT_DB_PATH
    if not path.is_absolute():
        path = REPO_ROOT / path
    return path


def api_port() -> int:
    return int(os.environ.get("ACCOUNTABLE_API_PORT", "8000"))


def web_port() -> int:
    return int(os.environ.get("ACCOUNTABLE_WEB_PORT", "5173"))


def is_real_db(path: Path) -> bool:
    """True when the path is the user's own database (data/accountable.db)."""
    try:
        return path.resolve() == DEFAULT_DB_PATH.resolve()
    except OSError:
        return False


def refuse_real_db(path: Path) -> None:
    """Guard used by the test suites (NFR-8): stop if they would touch real data."""
    if is_real_db(path):
        raise RuntimeError(
            f"Refusing to run tests against the real database {path}. "
            "Set ACCOUNTABLE_DB_PATH to a temporary file."
        )
