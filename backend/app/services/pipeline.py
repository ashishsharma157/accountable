from __future__ import annotations

from calendar import monthrange
from datetime import date

import sqlalchemy as sa
from fastapi import HTTPException
from sqlalchemy.engine import Connection

from .. import clock
from ..db import deals
from ..stages import OPEN_STAGES, STAGES
from .deals import EXPECTED, _from, search_clause, select_deals, serialize

FIRST_PAGE = 50
FILTERS = ("all", "late", "month")


def _filters(q: str | None, flt: str | None) -> list:
    where = []
    s = search_clause(q)
    if s is not None:
        where.append(s)
    today = clock.today()
    if flt == "late":
        where += [deals.c.stage.in_(OPEN_STAGES), deals.c.close_date < today]
    elif flt == "month":
        first = date(today.year, today.month, 1)
        last = date(today.year, today.month, monthrange(today.year, today.month)[1])
        where.append(deals.c.close_date.between(first, last))
    elif flt not in (None, "", "all"):
        raise HTTPException(422, "Unknown filter")
    return where


def _totals(conn: Connection, where: list) -> dict:
    row = conn.execute(
        sa.select(
            sa.func.count(),
            sa.func.coalesce(sa.func.sum(deals.c.value_cents), 0),
            sa.func.coalesce(sa.func.sum(EXPECTED), 0),
        )
        .select_from(_from())
        .where(*where)
    ).one()
    return {"count": row[0], "value_cents": row[1], "expected_cents": row[2]}


def column_totals(conn: Connection, stage: str, q: str | None = None, flt: str | None = None) -> dict:
    return _totals(conn, [deals.c.stage == stage, *_filters(q, flt)])


def board_totals(conn: Connection, q: str | None = None, flt: str | None = None) -> dict:
    """BR-6: open deals only."""
    return _totals(conn, [deals.c.stage.in_(OPEN_STAGES), *_filters(q, flt)])


def _cards(conn: Connection, stage: str, where: list, offset: int, limit: int) -> list[dict]:
    rows = conn.execute(
        select_deals()
        .where(deals.c.stage == stage, *where)
        .order_by(deals.c.position, deals.c.id)
        .offset(offset)
        .limit(limit)
    ).mappings()
    return [serialize(r) for r in rows]


def board(conn: Connection, q: str | None = None, flt: str | None = None) -> dict:
    where = _filters(q, flt)
    columns = []
    for stage in STAGES:
        t = column_totals(conn, stage, q, flt)
        columns.append({"stage": stage, **t, "deals": _cards(conn, stage, where, 0, FIRST_PAGE)})
    today = clock.today()
    late = conn.execute(
        sa.select(sa.func.count())
        .select_from(_from())
        .where(deals.c.stage.in_(OPEN_STAGES), deals.c.close_date < today, *([search_clause(q)] if search_clause(q) is not None else []))
    ).scalar()
    return {
        "columns": columns,
        "board": board_totals(conn, q, flt),
        "filtered": bool((q and q.strip()) or flt not in (None, "", "all")),
        "late_count": late,
    }


def column(conn: Connection, stage: str, offset: int, limit: int, q: str | None, flt: str | None) -> dict:
    if stage not in STAGES:
        raise HTTPException(404, "Unknown stage")
    if offset < 0 or not 1 <= limit <= 200:
        raise HTTPException(422, "Bad offset or limit")
    where = _filters(q, flt)
    return {"stage": stage, "offset": offset, "deals": _cards(conn, stage, where, offset, limit)}
