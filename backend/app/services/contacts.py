from __future__ import annotations

import sqlalchemy as sa
from fastapi import HTTPException
from sqlalchemy.engine import Connection

from ..db import activities, contacts, deals
from ..db import organizations as orgs
from . import listing
from .common import count, insert, refuse_null, require, require_link, stamp_new, stamp_update

SORT = {
    "name": sa.func.lower(contacts.c.name),
    "organization": sa.func.lower(orgs.c.name),
    "job_title": sa.func.lower(contacts.c.job_title),
    "email": sa.func.lower(contacts.c.email),
    "phone": contacts.c.phone,
    "status": sa.case({"lead": 0, "qualified": 1, "customer": 2}, value=contacts.c.status),
}


def _select():
    return sa.select(contacts, orgs.c.name.label("organization_name")).select_from(
        contacts.outerjoin(orgs, contacts.c.organization_id == orgs.c.id)
    )


def _search(q):
    return listing.contains_any(
        q, contacts.c.name, contacts.c.email, contacts.c.phone, contacts.c.job_title, orgs.c.name
    )


def list_contacts(
    conn: Connection,
    p: listing.ListParams,
    status: str | None = None,
    organization_id: int | None = None,
) -> dict:
    listing.check(p, SORT)
    if status is not None and status not in ("lead", "qualified", "customer"):
        raise HTTPException(422, "Unknown status")
    where = []
    s = _search(p.q)
    if s is not None:
        where.append(s)
    if status:
        where.append(contacts.c.status == status)
    if organization_id is not None:
        where.append(contacts.c.organization_id == organization_id)
    stmt = (
        _select()
        .where(*where)
        .order_by(listing.order(SORT[p.sort or "name"], p.dir), contacts.c.id)
    )
    count_stmt = (
        sa.select(sa.func.count())
        .select_from(contacts.outerjoin(orgs, contacts.c.organization_id == orgs.c.id))
        .where(*where)
    )
    return listing.page(conn, stmt, count_stmt, p)


def status_counts(conn: Connection, q: str | None) -> dict:
    stmt = (
        sa.select(contacts.c.status, sa.func.count())
        .select_from(contacts.outerjoin(orgs, contacts.c.organization_id == orgs.c.id))
        .group_by(contacts.c.status)
    )
    s = _search(q)
    if s is not None:
        stmt = stmt.where(s)
    out = {"lead": 0, "qualified": 0, "customer": 0}
    for status, n in conn.execute(stmt):
        out[status] = n
    out["all"] = sum(out.values())
    return out


def get(conn: Connection, id_: int) -> dict:
    row = conn.execute(_select().where(contacts.c.id == id_)).mappings().first()
    if row is None:
        raise HTTPException(404, "Contact not found")
    return dict(row)


def create(conn: Connection, values: dict) -> dict:
    require_link(conn, orgs, values.get("organization_id"), "Organization")
    id_ = insert(conn, contacts, stamp_new(values))
    return get(conn, id_)


def update(conn: Connection, id_: int, values: dict) -> dict:
    require(conn, contacts, id_, "Contact")
    refuse_null(values, "name", "status")
    require_link(conn, orgs, values.get("organization_id"), "Organization")
    if values:
        conn.execute(sa.update(contacts).where(contacts.c.id == id_).values(**stamp_update(values)))
    return get(conn, id_)


def delete_impact(conn: Connection, id_: int) -> dict:
    row = require(conn, contacts, id_, "Contact")
    return {
        "name": row["name"],
        "deals": count(conn, deals, deals.c.main_contact_id == id_),
        "activities": count(conn, activities, activities.c.contact_id == id_),
    }


def delete(conn: Connection, id_: int) -> None:
    """BR-10: activities and deals are kept, unlinked (ON DELETE SET NULL)."""
    require(conn, contacts, id_, "Contact")
    conn.execute(sa.delete(contacts).where(contacts.c.id == id_))
