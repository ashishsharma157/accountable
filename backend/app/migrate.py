"""Runs Alembic migrations from code, on startup and in tests."""

from __future__ import annotations

from pathlib import Path

from alembic import command
from alembic.config import Config
from alembic.runtime.migration import MigrationContext

from .db import get_engine

BACKEND_DIR = Path(__file__).resolve().parents[1]


def alembic_config() -> Config:
    cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_DIR / "migrations"))
    return cfg


def upgrade(path: Path | None = None, revision: str = "head") -> None:
    engine = get_engine(path)
    cfg = alembic_config()
    with engine.begin() as conn:
        cfg.attributes["connection"] = conn
        command.upgrade(cfg, revision)


def current_revision(path: Path | None = None) -> str | None:
    engine = get_engine(path)
    with engine.connect() as conn:
        return MigrationContext.configure(conn).get_current_revision()
