"""Engine and tables (spec §6). SQLAlchemy Core only, no raw SQL."""

from __future__ import annotations

from pathlib import Path

import sqlalchemy as sa
from sqlalchemy import event
from sqlalchemy.engine import Engine

from . import config
from .stages import ACTIVITY_TYPES, CONTACT_STATUSES, STAGES

metadata = sa.MetaData()


def _in(col: str, values: list[str]) -> str:
    return f"{col} IN ({', '.join(repr(v) for v in values)})"


def _timestamps() -> list[sa.Column]:
    return [
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
    ]


organizations = sa.Table(
    "organizations",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.Text, nullable=False),
    sa.Column("website", sa.Text),
    sa.Column("industry", sa.Text),
    sa.Column("notes", sa.Text),
    *_timestamps(),
)

contacts = sa.Table(
    "contacts",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.Text, nullable=False),
    sa.Column("email", sa.Text),
    sa.Column("phone", sa.Text),
    sa.Column("job_title", sa.Text),
    sa.Column(
        "organization_id",
        sa.Integer,
        sa.ForeignKey("organizations.id", ondelete="SET NULL"),
    ),
    sa.Column("status", sa.Text, nullable=False, server_default="lead"),
    *_timestamps(),
    sa.CheckConstraint(_in("status", CONTACT_STATUSES), name="ck_contacts_status"),
)

deals = sa.Table(
    "deals",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.Text, nullable=False),
    sa.Column(
        "organization_id",
        sa.Integer,
        sa.ForeignKey("organizations.id", ondelete="SET NULL"),
    ),
    sa.Column(
        "main_contact_id",
        sa.Integer,
        sa.ForeignKey("contacts.id", ondelete="SET NULL"),
    ),
    sa.Column("stage", sa.Text, nullable=False),
    sa.Column("value_cents", sa.Integer, nullable=False),
    sa.Column("probability", sa.Integer, nullable=False),
    sa.Column("close_date", sa.Date),
    sa.Column("position", sa.Integer, nullable=False, server_default="0"),
    sa.Column("furthest_stage", sa.Text, nullable=False),
    *_timestamps(),
    sa.CheckConstraint(_in("stage", STAGES), name="ck_deals_stage"),
    sa.CheckConstraint("value_cents >= 0", name="ck_deals_value"),
    sa.CheckConstraint("probability BETWEEN 0 AND 100", name="ck_deals_probability"),
)

activities = sa.Table(
    "activities",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("type", sa.Text, nullable=False),
    sa.Column("description", sa.Text, nullable=False),
    sa.Column("occurred_at", sa.DateTime, nullable=False),
    sa.Column("contact_id", sa.Integer, sa.ForeignKey("contacts.id", ondelete="SET NULL")),
    sa.Column("deal_id", sa.Integer, sa.ForeignKey("deals.id", ondelete="SET NULL")),
    sa.Column("follow_up_date", sa.Date),
    sa.Column("done", sa.Boolean, nullable=False, server_default=sa.false()),
    sa.Column("from_stage", sa.Text),
    sa.Column("to_stage", sa.Text),
    *_timestamps(),
    sa.CheckConstraint(_in("type", ACTIVITY_TYPES), name="ck_activities_type"),
)

sa.Index("ix_organizations_name_lower", sa.func.lower(organizations.c.name))
sa.Index("ix_organizations_industry", organizations.c.industry)
sa.Index("ix_contacts_name", contacts.c.name)
sa.Index("ix_contacts_email", contacts.c.email)
sa.Index("ix_contacts_organization_id", contacts.c.organization_id)
sa.Index("ix_contacts_status", contacts.c.status)
sa.Index("ix_deals_name", deals.c.name)
sa.Index("ix_deals_organization_id", deals.c.organization_id)
sa.Index("ix_deals_main_contact_id", deals.c.main_contact_id)
sa.Index("ix_deals_stage_position", deals.c.stage, deals.c.position)
sa.Index("ix_deals_close_date", deals.c.close_date)
sa.Index("ix_activities_occurred_at", activities.c.occurred_at)
sa.Index("ix_activities_contact_id", activities.c.contact_id)
sa.Index("ix_activities_deal_id", activities.c.deal_id)
sa.Index("ix_activities_done_follow_up", activities.c.done, activities.c.follow_up_date)


def _on_connect(dbapi_conn, _record) -> None:
    cur = dbapi_conn.cursor()
    cur.execute("PRAGMA foreign_keys = ON")
    cur.execute("PRAGMA journal_mode = WAL")
    cur.execute("PRAGMA busy_timeout = 5000")
    cur.close()


_ENGINES: dict[str, Engine] = {}


def _engine_for(path: str) -> Engine:
    engine = _ENGINES.get(path)
    if engine is None:
        engine = sa.create_engine(f"sqlite:///{path}", future=True)
        event.listen(engine, "connect", _on_connect)
        _ENGINES[path] = engine
    return engine


def get_engine(path: Path | None = None) -> Engine:
    path = path or config.db_path()
    path.parent.mkdir(parents=True, exist_ok=True)
    return _engine_for(str(path))


def dispose_engine(path: Path | None = None) -> None:
    """Close every cached engine's connections (so the file can be deleted) and forget them.

    `path` is accepted for callers that name the database; all engines are disposed.
    """
    for engine in list(_ENGINES.values()):
        engine.dispose()
    _ENGINES.clear()
