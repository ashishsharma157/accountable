from __future__ import annotations

import sqlalchemy as sa
from fastapi import HTTPException
from sqlalchemy.engine import Connection

from .. import clock


def stamp_new(values: dict) -> dict:
    now = clock.now()
    return {**values, "created_at": now, "updated_at": now}


def stamp_update(values: dict) -> dict:
    return {**values, "updated_at": clock.now()}


def insert(conn: Connection, table: sa.Table, values: dict) -> int:
    """Insert one row and return its new id."""
    return conn.execute(sa.insert(table).values(**values).returning(table.c.id)).scalar_one()


def require(conn: Connection, table: sa.Table, id_: int, label: str):
    row = conn.execute(sa.select(table).where(table.c.id == id_)).mappings().first()
    if row is None:
        raise HTTPException(404, f"{label} not found")
    return row


def require_link(conn: Connection, table: sa.Table, id_: int | None, label: str) -> None:
    """422 when a linked record (organization, contact, deal) doesn't exist."""
    if id_ is None:
        return
    found = conn.execute(sa.select(table.c.id).where(table.c.id == id_)).first()
    if found is None:
        raise HTTPException(422, f"{label} {id_} doesn't exist")


def refuse_null(values: dict, *keys: str) -> None:
    for k in keys:
        if k in values and values[k] is None:
            raise HTTPException(422, f"{k} can't be empty")


def count(conn: Connection, table: sa.Table, *where) -> int:
    return conn.execute(sa.select(sa.func.count()).select_from(table).where(*where)).scalar() or 0
