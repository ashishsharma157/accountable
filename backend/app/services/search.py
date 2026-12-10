from __future__ import annotations

import sqlalchemy as sa
from sqlalchemy.engine import Connection

from ..db import contacts, deals
from ..db import organizations as orgs
from . import listing
from .deals import select_deals, serialize

LIMIT = 5


def search(conn: Connection, q: str) -> dict:
    """R-SEARCH-1: two or more characters; up to 5 of each kind."""
    q = (q or "").strip()
    if len(q) < 2:
        return {"q": q, "organizations": [], "contacts": [], "deals": []}
    o = conn.execute(
        sa.select(orgs.c.id, orgs.c.name, orgs.c.industry)
        .where(listing.contains(q, orgs.c.name, orgs.c.industry))
        .order_by(sa.func.lower(orgs.c.name))
        .limit(LIMIT)
    ).mappings()
    c = conn.execute(
        sa.select(
            contacts.c.id,
            contacts.c.name,
            contacts.c.email,
            contacts.c.status,
            orgs.c.name.label("organization_name"),
        )
        .select_from(contacts.outerjoin(orgs, contacts.c.organization_id == orgs.c.id))
        .where(listing.contains(q, contacts.c.name, contacts.c.email))
        .order_by(sa.func.lower(contacts.c.name))
        .limit(LIMIT)
    ).mappings()
    d = conn.execute(
        select_deals()
        .where(listing.contains(q, deals.c.name))
        .order_by(sa.func.lower(deals.c.name))
        .limit(LIMIT)
    ).mappings()
    return {
        "q": q,
        "organizations": [dict(r) for r in o],
        "contacts": [dict(r) for r in c],
        "deals": [serialize(r) for r in d],
    }
