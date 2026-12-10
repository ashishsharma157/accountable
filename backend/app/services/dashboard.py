"""GET /api/dashboard: every figure computed from the data at the time of the call."""

from __future__ import annotations

from datetime import date, timedelta

import sqlalchemy as sa
from sqlalchemy.engine import Connection

from .. import clock, rules
from ..db import activities as acts
from ..db import deals
from ..seed import months_back
from ..stages import OPEN_STAGES
from .activities import NEWEST_FIRST, select_activities
from .activities import serialize as act_serialize
from .deals import EXPECTED

FOLLOW_UP_LIMIT = 50
UPCOMING_DAYS = 14
RECENT = 15


def _months(today: date) -> list[tuple[str, date, date]]:
    out = []
    for n in range(11, -1, -1):
        first, last = months_back(today, n)
        out.append((first.strftime("%Y-%m"), first, last))
    return out


def _sum_value(conn, *where) -> tuple[int, int]:
    row = conn.execute(
        sa.select(sa.func.count(), sa.func.coalesce(sa.func.sum(deals.c.value_cents), 0)).where(
            *where
        )
    ).one()
    return row[0], row[1]


def open_follow_ups(conn: Connection, limit: int | None = None) -> dict:
    """BR-12: open follow-ups by group, oldest first, each with its full count.

    The dashboard takes the first `limit` of each group; GET /api/follow-ups (the
    dashboard's "Show all") takes them all.
    """
    today = clock.today()
    horizon = today + timedelta(days=UPCOMING_DAYS)
    open_fu = sa.and_(acts.c.done.is_(False), acts.c.follow_up_date.is_not(None))
    groups = {
        "overdue": acts.c.follow_up_date < today,
        "today": acts.c.follow_up_date == today,
        "upcoming": sa.and_(acts.c.follow_up_date > today, acts.c.follow_up_date <= horizon),
    }
    out = {}
    for name, cond in groups.items():
        n = conn.execute(sa.select(sa.func.count()).select_from(acts).where(open_fu, cond)).scalar()
        stmt = (
            select_activities()
            .where(open_fu, cond)
            .order_by(acts.c.follow_up_date, acts.c.occurred_at, acts.c.id)
        )
        if limit is not None:
            stmt = stmt.limit(limit)
        out[name] = {"count": n, "items": [act_serialize(r) for r in conn.execute(stmt).mappings()]}
    return out


def dashboard(conn: Connection) -> dict:
    today = clock.today()
    months = _months(today)
    first_this, _ = months_back(today, 0)
    first_last, last_last = months_back(today, 1)

    # Closed deals by month, from one grouped query.
    month = sa.func.strftime("%Y-%m", deals.c.close_date)
    rows = conn.execute(
        sa.select(month, deals.c.stage, sa.func.count(), sa.func.sum(deals.c.value_cents))
        .where(
            deals.c.stage.in_(["won", "lost"]),
            deals.c.close_date >= months[0][1],
            deals.c.close_date <= today,
        )
        .group_by(month, deals.c.stage)
    ).all()
    by = {(m, s): (n, v) for m, s, n, v in rows}
    revenue_by_month = []
    closed_by_month = []
    for key, _first, _last in months:
        wn, wv = by.get((key, "won"), (0, 0))
        ln, lv = by.get((key, "lost"), (0, 0))
        revenue_by_month.append({"month": key, "value_cents": wv, "count": wn})
        closed_by_month.append(
            {
                "month": key,
                "won_count": wn,
                "won_value_cents": wv,
                "lost_count": ln,
                "lost_value_cents": lv,
            }
        )

    won_this = _sum_value(
        conn, deals.c.stage == "won", deals.c.close_date.between(first_this, today)
    )
    won_last = _sum_value(
        conn, deals.c.stage == "won", deals.c.close_date.between(first_last, last_last)
    )

    # Open deals by stage.
    stage_rows: dict[str, tuple[int, int, int]] = {
        s: (n, v or 0, e or 0)
        for s, n, v, e in conn.execute(
            sa.select(
                deals.c.stage,
                sa.func.count(),
                sa.func.sum(deals.c.value_cents),
                sa.func.sum(EXPECTED),
            )
            .where(deals.c.stage.in_(OPEN_STAGES))
            .group_by(deals.c.stage)
        ).all()
    }
    open_by_stage = [
        {
            "stage": s,
            "count": count,
            "value_cents": value,
            "expected_cents": expected,
        }
        for s in OPEN_STAGES
        for count, value, expected in [stage_rows.get(s, (0, 0, 0))]
    ]
    open_count = sum(count for count, _, _ in stage_rows.values())
    open_value = sum(value for _, value, _ in stage_rows.values())
    open_expected = sum(expected for _, _, expected in stage_rows.values())

    funnel = rules.funnel(
        conn.execute(
            sa.select(deals.c.stage, deals.c.furthest_stage, deals.c.value_cents)
        ).mappings()
    )

    follow_ups = open_follow_ups(conn, FOLLOW_UP_LIMIT)

    recent = [
        act_serialize(r)
        for r in conn.execute(select_activities().order_by(*NEWEST_FIRST).limit(RECENT)).mappings()
    ]

    return {
        "today": today.isoformat(),
        "kpis": {
            "revenue_won_this_month_cents": won_this[1],
            "revenue_won_last_month_cents": won_last[1],
            "deals_won_this_month": won_this[0],
            "deals_won_last_month": won_last[0],
            "open_pipeline_cents": open_value,
            "open_deal_count": open_count,
            "expected_revenue_cents": open_expected,
            "negotiation_value_cents": stage_rows.get("negotiation", (0, 0, 0))[1] or 0,
            "overdue_follow_ups": follow_ups["overdue"]["count"],
        },
        "revenue_by_month": revenue_by_month,
        "closed_by_month": closed_by_month,
        "funnel": funnel,
        "open_by_stage": open_by_stage,
        "follow_ups": follow_ups,
        "recent_activity": recent,
    }
