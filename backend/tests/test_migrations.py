from datetime import datetime

import sqlalchemy as sa

from app import migrate
from app.db import activities, contacts, deals, get_engine, organizations
from app.services.common import insert


def test_new_database_upgrades_to_head(tmp_path):
    path = tmp_path / "fresh.db"
    assert migrate.current_revision(path) is None
    migrate.upgrade(path)
    assert migrate.current_revision(path) == "0001"
    names = set(sa.inspect(get_engine(path)).get_table_names())
    assert {"organizations", "contacts", "deals", "activities"} <= names


def test_foreign_keys_pragma_on_for_new_connection(tmp_path):
    path = tmp_path / "fk.db"
    migrate.upgrade(path)
    with get_engine(path).connect() as conn:
        fk = conn.exec_driver_sql("PRAGMA foreign_keys").scalar()
        jm = conn.exec_driver_sql("PRAGMA journal_mode").scalar()
    assert fk == 1
    assert jm == "wal"


def test_deleting_parent_sets_child_links_to_null(tmp_path):
    path = tmp_path / "cascade.db"
    migrate.upgrade(path)
    now = datetime(2026, 11, 30, 10, 0)
    ts = {"created_at": now, "updated_at": now}
    with get_engine(path).begin() as c:
        org = insert(c, organizations, {"name": "Org", **ts})
        con = insert(c, contacts, {"name": "Ann", "organization_id": org, **ts})
        deal = insert(
            c,
            deals,
            dict(
                name="D",
                organization_id=org,
                main_contact_id=con,
                stage="new",
                value_cents=100,
                probability=10,
                position=0,
                furthest_stage="new",
                **ts,
            ),
        )
        act = insert(
            c,
            activities,
            dict(type="note", description="x", occurred_at=now, contact_id=con, deal_id=deal, **ts),
        )
    with get_engine(path).begin() as c:
        c.execute(sa.delete(organizations).where(organizations.c.id == org))
        assert c.execute(sa.select(contacts.c.organization_id)).scalar() is None
        assert c.execute(sa.select(deals.c.organization_id)).scalar() is None
        c.execute(sa.delete(contacts).where(contacts.c.id == con))
        assert c.execute(sa.select(deals.c.main_contact_id)).scalar() is None
        assert c.execute(sa.select(activities.c.contact_id)).scalar() is None
        c.execute(sa.delete(deals).where(deals.c.id == deal))
        row = c.execute(sa.select(activities).where(activities.c.id == act)).one()
        assert row.deal_id is None and row.description == "x"


def _snapshot(path):
    """Every row of every table, for comparing before and after an upgrade."""
    with get_engine(path).connect() as c:
        return {
            t.name: [tuple(r) for r in c.execute(sa.select(t).order_by(t.c.id))]
            for t in (organizations, contacts, deals, activities)
        }


def test_old_database_with_sample_data_upgrades_with_every_row_intact(tmp_path):
    """Criterion 10: a database made by an older version opens in the current one with nothing lost.

    Each new migration adds its own case here: build the database at the revision before
    it, fill it, upgrade to head, and check the rows (and any new columns' defaults).
    """
    from datetime import date

    from app import seed

    path = tmp_path / "old.db"
    migrate.upgrade(path, "0001")
    assert migrate.current_revision(path) == "0001"
    with get_engine(path).begin() as conn:
        seed.load(conn, seed.build(date(2026, 11, 30), datetime(2026, 11, 30, 12, 0), seed.SEED))
    before = _snapshot(path)
    assert len(before["organizations"]) == 25 and len(before["deals"]) == 70

    migrate.upgrade(path)  # to head
    head = migrate.current_revision(path)
    assert head == "0001"  # update when a migration is added
    assert _snapshot(path) == before
