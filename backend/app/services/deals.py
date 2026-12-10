from __future__ import annotations

import sqlalchemy as sa
from fastapi import HTTPException
from sqlalchemy.engine import Connection

from .. import clock, rules
from ..db import activities, contacts, deals
from ..db import organizations as orgs
from ..stages import OPEN_STAGES, STAGES
from . import listing
from .common import count, insert, refuse_null, require, require_link, stamp_new

main_contact = contacts.alias("main_contact")
EXPECTED = (deals.c.value_cents * deals.c.probability + 50) // 100  # BR-6, per deal, in cents

SORT = {
    "name": sa.func.lower(deals.c.name),
    "organization": sa.func.lower(orgs.c.name),
    "contact": sa.func.lower(main_contact.c.name),
    "stage": sa.case({s: i for i, s in enumerate(STAGES)}, value=deals.c.stage),
    "value": deals.c.value_cents,
    "probability": deals.c.probability,
    "expected": EXPECTED,
    "close_date": deals.c.close_date,
}


def _from():
    return deals.outerjoin(orgs, deals.c.organization_id == orgs.c.id).outerjoin(
        main_contact, deals.c.main_contact_id == main_contact.c.id
    )


def select_deals():
    return sa.select(
        deals,
        orgs.c.name.label("organization_name"),
        main_contact.c.name.label("contact_name"),
    ).select_from(_from())


def serialize(row) -> dict:
    d = dict(row)
    d["expected_revenue_cents"] = rules.expected_revenue_cents(d["value_cents"], d["probability"])
    d["is_late"] = rules.is_late(d["stage"], d["close_date"], clock.today())
    return d


def search_clause(q):
    return listing.contains_any(q, deals.c.name, orgs.c.name, main_contact.c.name)


def list_deals(
    conn: Connection,
    p: listing.ListParams,
    stage: str | None = None,
    organization_id: int | None = None,
    contact_id: int | None = None,
) -> dict:
    listing.check(p, SORT)
    where = []
    s = search_clause(p.q)
    if s is not None:
        where.append(s)
    if stage == "open":
        where.append(deals.c.stage.in_(OPEN_STAGES))
    elif stage == "late":
        where.append(deals.c.stage.in_(OPEN_STAGES))
        where.append(deals.c.close_date < clock.today())
    elif stage:
        if stage not in STAGES:
            raise HTTPException(422, "Unknown stage")
        where.append(deals.c.stage == stage)
    if organization_id is not None:
        where.append(deals.c.organization_id == organization_id)
    if contact_id is not None:
        where.append(deals.c.main_contact_id == contact_id)
    stmt = (
        select_deals()
        .where(*where)
        .order_by(listing.order(SORT[p.sort or "close_date"], p.dir), deals.c.id)
    )
    count_stmt = sa.select(sa.func.count()).select_from(_from()).where(*where)
    return listing.page(conn, stmt, count_stmt, p, serialize)


def get(conn: Connection, id_: int) -> dict:
    row = conn.execute(select_deals().where(deals.c.id == id_)).mappings().first()
    if row is None:
        raise HTTPException(404, "Deal not found")
    return serialize(row)


def column_ids(conn: Connection, stage: str) -> list[int]:
    return list(
        conn.execute(
            sa.select(deals.c.id)
            .where(deals.c.stage == stage)
            .order_by(deals.c.position, deals.c.id)
        ).scalars()
    )


def write_positions(conn: Connection, stage: str, ids: list[int]) -> None:
    """Renumber a column 0..n (BR-8), touching only rows whose position changed."""
    current = (
        dict(conn.execute(sa.select(deals.c.id, deals.c.position).where(deals.c.id.in_(ids))).all())
        if ids
        else {}
    )
    changes = [
        {"_id": d, "_pos": i, "_stage": stage} for i, d in enumerate(ids) if current.get(d) != i
    ]
    if changes:
        conn.execute(
            sa.update(deals)
            .where(deals.c.id == sa.bindparam("_id"))
            .values(position=sa.bindparam("_pos"), stage=sa.bindparam("_stage")),
            changes,
        )


def _apply_stage_change(conn: Connection, deal: dict, new_stage: str, values: dict) -> dict:
    """BR-2 to BR-5 and BR-13 for a change of stage. Returns the column values to write."""
    old = deal["stage"]
    out = dict(values)
    out["stage"] = new_stage
    out["probability"] = rules.probability_after_update(
        old, new_stage, deal["probability"], values.get("probability")
    )
    # BR-3, unless the same request sets a new close date. A form that sends the date
    # unchanged (or blank when there is none) hasn't set one.
    if "close_date" not in values or values["close_date"] == deal["close_date"]:
        out["close_date"] = rules.close_date_after_stage_change(
            old, new_stage, deal["close_date"], clock.today()
        )
    out["furthest_stage"] = rules.furthest_stage_after(deal["furthest_stage"], new_stage)
    contact_id = values.get("main_contact_id", deal["main_contact_id"])
    customer = rules.contact_to_make_customer(old, new_stage, contact_id)
    if customer is not None:
        conn.execute(
            sa.update(contacts)
            .where(contacts.c.id == customer)
            .values(status="customer", updated_at=clock.now())
        )
    entry = rules.stage_change_entry(deal["id"], old, new_stage, contact_id, clock.now())
    conn.execute(sa.insert(activities).values(**stamp_new(entry)))
    return out


def _check_links(conn: Connection, values: dict) -> None:
    require_link(conn, orgs, values.get("organization_id"), "Organization")
    require_link(conn, contacts, values.get("main_contact_id"), "Contact")


def create(conn: Connection, values: dict) -> dict:
    _check_links(conn, values)
    stage = values["stage"]
    row = dict(values)
    row["probability"] = rules.initial_probability(stage, values.get("probability"))
    row["furthest_stage"] = rules.furthest_stage_after(None, stage)
    if stage in ("won", "lost") and row.get("close_date") is None:
        row["close_date"] = clock.today()
    row["position"] = 0
    id_ = insert(conn, deals, stamp_new(row))
    ids = column_ids(conn, stage)
    ids.remove(id_)
    write_positions(conn, stage, [id_, *ids])  # BR-8: top of its column
    customer = row.get("main_contact_id") if stage == "won" else None  # BR-4
    if customer is not None:
        conn.execute(
            sa.update(contacts)
            .where(contacts.c.id == customer)
            .values(status="customer", updated_at=clock.now())
        )
    return get(conn, id_)


def update(conn: Connection, id_: int, values: dict) -> dict:
    deal = dict(require(conn, deals, id_, "Deal"))
    refuse_null(values, "name", "stage", "value_cents")
    _check_links(conn, values)
    new_stage = values.get("stage", deal["stage"])
    values = dict(values)
    if values.get("probability") is None:
        values.pop("probability", None)
    if new_stage != deal["stage"]:
        values = _apply_stage_change(conn, deal, new_stage, values)
        old_ids = [d for d in column_ids(conn, deal["stage"]) if d != id_]
        new_ids = [id_, *column_ids(conn, new_stage)]  # BR-8: top of the new column
        conn.execute(
            sa.update(deals).where(deals.c.id == id_).values(**values, updated_at=clock.now())
        )
        write_positions(conn, deal["stage"], old_ids)
        write_positions(conn, new_stage, new_ids)
    else:
        values.pop("stage", None)
        if values:
            conn.execute(
                sa.update(deals).where(deals.c.id == id_).values(**values, updated_at=clock.now())
            )
    return get(conn, id_)


def move(conn: Connection, id_: int, stage: str, index: int) -> dict:
    """POST /api/deals/{id}/move: BR-2 to BR-5 and BR-8 in one transaction."""
    deal = dict(require(conn, deals, id_, "Deal"))
    old = deal["stage"]
    columns = {old: column_ids(conn, old)}
    if stage != old:
        columns[stage] = column_ids(conn, stage)
    new_cols = rules.move_card(columns, id_, stage, index)
    if stage != old:
        values = _apply_stage_change(conn, deal, stage, {})
        conn.execute(
            sa.update(deals).where(deals.c.id == id_).values(**values, updated_at=clock.now())
        )
    write_positions(conn, old, new_cols[old])
    if stage != old:
        write_positions(conn, stage, new_cols[stage])
    from .pipeline import board_totals, column_totals

    return {
        "deal": get(conn, id_),
        "columns": {s: column_totals(conn, s) for s in dict.fromkeys([old, stage])},
        "board": board_totals(conn),
    }


def delete_impact(conn: Connection, id_: int) -> dict:
    row = require(conn, deals, id_, "Deal")
    return {"name": row["name"], "activities": count(conn, activities, activities.c.deal_id == id_)}


def delete(conn: Connection, id_: int) -> None:
    """BR-11: activities are kept, unlinked (ON DELETE SET NULL); the column is renumbered."""
    deal = require(conn, deals, id_, "Deal")
    conn.execute(sa.delete(deals).where(deals.c.id == id_))
    write_positions(conn, deal["stage"], column_ids(conn, deal["stage"]))
