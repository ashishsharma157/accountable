from __future__ import annotations

import sqlalchemy as sa
from fastapi import HTTPException
from sqlalchemy.engine import Connection

from .. import clock, rules
from ..db import activities as acts, contacts, deals
from .common import require, require_link, stamp_new, stamp_update

TIMELINE_PAGE = 50


def select_activities():
    return sa.select(
        acts,
        contacts.c.name.label("contact_name"),
        deals.c.name.label("deal_name"),
        deals.c.stage.label("deal_stage"),
    ).select_from(
        acts.outerjoin(contacts, acts.c.contact_id == contacts.c.id).outerjoin(
            deals, acts.c.deal_id == deals.c.id
        )
    )


def serialize(row) -> dict:
    d = dict(row)
    d["follow_up_status"] = rules.follow_up_group(d["follow_up_date"], d["done"], clock.today())
    return d


NEWEST_FIRST = (acts.c.occurred_at.desc(), acts.c.id.desc())


def timeline(conn: Connection, *, contact_id: int | None = None, deal_id: int | None = None, page: int = 1) -> dict:
    if contact_id is not None:
        require(conn, contacts, contact_id, "Contact")
        where = acts.c.contact_id == contact_id
    else:
        require(conn, deals, deal_id, "Deal")
        where = acts.c.deal_id == deal_id
    total = conn.execute(sa.select(sa.func.count()).select_from(acts).where(where)).scalar()
    rows = conn.execute(
        select_activities()
        .where(where)
        .order_by(*NEWEST_FIRST)
        .limit(TIMELINE_PAGE)
        .offset((max(page, 1) - 1) * TIMELINE_PAGE)
    ).mappings()
    return {"items": [serialize(r) for r in rows], "total": total, "page": page, "page_size": TIMELINE_PAGE}


def get(conn: Connection, id_: int) -> dict:
    row = conn.execute(select_activities().where(acts.c.id == id_)).mappings().first()
    if row is None:
        raise HTTPException(404, "Activity not found")
    return serialize(row)


def _editable(conn: Connection, id_: int):
    row = require(conn, acts, id_, "Activity")
    if row["type"] == "stage_change":
        raise HTTPException(409, "Stage changes are the deal's history and can't be changed")
    return row


def create(conn: Connection, values: dict) -> dict:
    require_link(conn, contacts, values.get("contact_id"), "Contact")
    require_link(conn, deals, values.get("deal_id"), "Deal")
    values = dict(values)
    if values.get("occurred_at") is None:
        values["occurred_at"] = clock.now()
    id_ = conn.execute(sa.insert(acts).values(**stamp_new(values))).inserted_primary_key[0]
    return get(conn, id_)


def update(conn: Connection, id_: int, values: dict) -> dict:
    row = _editable(conn, id_)
    for k in ("type", "description", "occurred_at", "done"):
        if k in values and values[k] is None:
            raise HTTPException(422, f"{k} can't be empty")
    require_link(conn, contacts, values.get("contact_id"), "Contact")
    require_link(conn, deals, values.get("deal_id"), "Deal")
    contact_id = values.get("contact_id", row["contact_id"])
    deal_id = values.get("deal_id", row["deal_id"])
    if contact_id is None and deal_id is None:
        raise HTTPException(422, "Choose a contact, a deal or both")
    if values:
        conn.execute(sa.update(acts).where(acts.c.id == id_).values(**stamp_update(values)))
    return get(conn, id_)


def set_done(conn: Connection, id_: int, done: bool) -> dict:
    require(conn, acts, id_, "Activity")
    conn.execute(sa.update(acts).where(acts.c.id == id_).values(**stamp_update({"done": done})))
    return get(conn, id_)


def delete(conn: Connection, id_: int) -> None:
    _editable(conn, id_)
    conn.execute(sa.delete(acts).where(acts.c.id == id_))
