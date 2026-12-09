from __future__ import annotations

import sqlalchemy as sa
from sqlalchemy.engine import Connection

from ..db import contacts, deals, organizations as orgs
from ..stages import OPEN_STAGES
from . import listing
from .common import count, require, stamp_new, stamp_update


def _counts():
    c = (
        sa.select(contacts.c.organization_id.label("oid"), sa.func.count().label("n"))
        .where(contacts.c.organization_id.is_not(None))
        .group_by(contacts.c.organization_id)
        .subquery("cc")
    )
    d = (
        sa.select(
            deals.c.organization_id.label("oid"),
            sa.func.count().label("n"),
            sa.func.sum(deals.c.value_cents).label("v"),
        )
        .where(deals.c.organization_id.is_not(None), deals.c.stage.in_(OPEN_STAGES))
        .group_by(deals.c.organization_id)
        .subquery("od")
    )
    return c, d


def _select():
    c, d = _counts()
    contact_count = sa.func.coalesce(c.c.n, 0).label("contact_count")
    open_deal_count = sa.func.coalesce(d.c.n, 0).label("open_deal_count")
    open_value = sa.func.coalesce(d.c.v, 0).label("open_value_cents")
    stmt = sa.select(orgs, contact_count, open_deal_count, open_value).select_from(
        orgs.outerjoin(c, c.c.oid == orgs.c.id).outerjoin(d, d.c.oid == orgs.c.id)
    )
    return stmt, {
        "name": sa.func.lower(orgs.c.name),
        "industry": sa.func.lower(orgs.c.industry),
        "website": sa.func.lower(orgs.c.website),
        "contact_count": contact_count,
        "open_deal_count": open_deal_count,
        "open_value": open_value,
    }


def list_organizations(conn: Connection, p: listing.ListParams) -> dict:
    stmt, keys = _select()
    listing.check(p, keys)
    where = listing.contains_any(p.q, orgs.c.name, orgs.c.industry, orgs.c.website)
    count_stmt = sa.select(sa.func.count()).select_from(orgs)
    if where is not None:
        stmt = stmt.where(where)
        count_stmt = count_stmt.where(where)
    key = p.sort or "name"
    stmt = stmt.order_by(listing.order(keys[key], p.dir), orgs.c.id)
    return listing.page(conn, stmt, count_stmt, p)


def get(conn: Connection, id_: int) -> dict:
    row = dict(require(conn, orgs, id_, "Organization"))
    row["contact_count"] = count(conn, contacts, contacts.c.organization_id == id_)
    row["deal_count"] = count(conn, deals, deals.c.organization_id == id_)
    open_deals = sa.and_(deals.c.organization_id == id_, deals.c.stage.in_(OPEN_STAGES))
    row["open_deal_count"] = count(conn, deals, open_deals)
    row["open_value_cents"] = (
        conn.execute(sa.select(sa.func.coalesce(sa.func.sum(deals.c.value_cents), 0)).where(open_deals)).scalar()
    )
    return row


def create(conn: Connection, values: dict) -> dict:
    id_ = conn.execute(sa.insert(orgs).values(**stamp_new(values))).inserted_primary_key[0]
    return get(conn, id_)


def update(conn: Connection, id_: int, values: dict) -> dict:
    require(conn, orgs, id_, "Organization")
    if values:
        conn.execute(sa.update(orgs).where(orgs.c.id == id_).values(**stamp_update(values)))
    return get(conn, id_)


def delete_impact(conn: Connection, id_: int) -> dict:
    row = require(conn, orgs, id_, "Organization")
    return {
        "name": row["name"],
        "contacts": count(conn, contacts, contacts.c.organization_id == id_),
        "deals": count(conn, deals, deals.c.organization_id == id_),
    }


def delete(conn: Connection, id_: int) -> None:
    """BR-9: contacts and deals are kept with no organization (ON DELETE SET NULL)."""
    require(conn, orgs, id_, "Organization")
    conn.execute(sa.delete(orgs).where(orgs.c.id == id_))
