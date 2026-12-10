"""Shared q / sort / dir / page handling with whitelisted sort keys (spec §7)."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass

import sqlalchemy as sa
from fastapi import HTTPException
from sqlalchemy.engine import Connection
from sqlalchemy.sql import ColumnElement, Select

PAGE_SIZES = (25, 50, 100)


@dataclass
class ListParams:
    q: str | None = None
    sort: str | None = None
    dir: str = "asc"
    page: int = 1
    page_size: int = 25


def check(params: ListParams, sort_keys: Mapping[str, object]) -> None:
    if params.sort is not None and params.sort not in sort_keys:
        raise HTTPException(422, f"Unknown sort key {params.sort!r}")
    if params.dir not in ("asc", "desc"):
        raise HTTPException(422, "dir must be asc or desc")
    if params.page < 1:
        raise HTTPException(422, "page must be 1 or more")
    if not 1 <= params.page_size <= 100:
        raise HTTPException(422, "page_size must be between 1 and 100")


def escape_like(q: str) -> str:
    return q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def contains_any(q: str | None, *cols) -> ColumnElement[bool] | None:
    """Case-insensitive LIKE '%q%' across the columns; None when there is no search."""
    if not q or not q.strip():
        return None
    return contains(q, *cols)


def contains(q: str, *cols) -> ColumnElement[bool]:
    """Case-insensitive LIKE '%q%' across the columns."""
    pattern = f"%{escape_like(q.strip())}%"
    return sa.or_(*(c.ilike(pattern, escape="\\") for c in cols))


def order(col, direction: str):
    o = col.desc() if direction == "desc" else col.asc()
    return o.nulls_last()


def page(conn: Connection, stmt: Select, count_stmt: Select, params: ListParams, row=dict) -> dict:
    """The list shape from spec §7: {items, total, page, page_size}."""
    total = conn.execute(count_stmt).scalar() or 0
    rows = conn.execute(
        stmt.limit(params.page_size).offset((params.page - 1) * params.page_size)
    ).mappings()
    return {
        "items": [row(r) for r in rows],
        "total": total,
        "page": params.page,
        "page_size": params.page_size,
    }
