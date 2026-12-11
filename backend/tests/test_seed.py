import sqlite3
from collections import Counter, defaultdict
from datetime import date, datetime

import sqlalchemy as sa

from app import config, migrate, rules, seed
from app.db import activities, contacts, deals, get_engine, organizations
from app.main import prepare_database

TODAY = date(2026, 11, 30)
NOW = datetime(2026, 11, 30, 10, 30)


def data():
    return seed.build(TODAY, NOW)


def test_record_counts():
    d = data()
    assert len(d["organizations"]) == 25
    assert len({o["industry"] for o in d["organizations"]}) >= 8
    assert len(d["contacts"]) == 120
    assert Counter(c["status"] for c in d["contacts"]) == {
        "lead": 50,
        "qualified": 35,
        "customer": 35,
    }
    assert len(d["deals"]) == 70
    user = [a for a in d["activities"] if a["type"] != "stage_change"]
    assert len(user) == 300


def test_every_stage_has_deals_and_every_month_has_won_and_lost():
    d = data()
    stages = Counter(x["stage"] for x in d["deals"])
    assert set(stages) == {"new", "qualified", "proposal", "negotiation", "won", "lost"}
    assert stages["won"] == 20
    for n in range(12):
        first, last = seed.months_back(TODAY, n)
        for s in ("won", "lost"):
            assert any(x["stage"] == s and first <= x["close_date"] <= last for x in d["deals"]), (
                f"no {s} deal {n} months back"
            )


def test_late_deals_and_follow_ups():
    d = data()
    assert sum(rules.is_late(x["stage"], x["close_date"], TODAY) for x in d["deals"]) == 5
    groups = Counter(
        rules.follow_up_group(a["follow_up_date"], a["done"], TODAY) for a in d["activities"]
    )
    assert groups["overdue"] == 6
    assert groups["today"] == 3
    assert groups["upcoming"] == 16
    assert any(a["done"] and a["follow_up_date"] for a in d["activities"])


def test_values_and_dates_in_range():
    d = data()
    for x in d["deals"]:
        assert 200_000 <= x["value_cents"] <= 18_000_000
        if x["stage"] in ("won", "lost"):
            assert x["close_date"] <= TODAY
    for a in d["activities"]:
        assert a["occurred_at"] <= NOW
        assert a["contact_id"] or a["deal_id"]


def test_won_deals_main_contacts_are_customers():
    d = data()
    status = {c["id"]: c["status"] for c in d["contacts"]}
    for x in d["deals"]:
        if x["stage"] == "won":
            assert x["main_contact_id"] and status[x["main_contact_id"]] == "customer"


def test_stage_history_leads_to_current_stage_and_furthest_is_consistent():
    d = data()
    hist = defaultdict(list)
    for a in d["activities"]:
        if a["type"] == "stage_change":
            hist[a["deal_id"]].append(a)
    for x in d["deals"]:
        entries = sorted(hist[x["id"]], key=lambda a: (a["occurred_at"], a["id"]))
        stage, furthest = "new", "new"
        for e in entries:
            assert e["from_stage"] == stage
            assert e["description"] == rules.stage_change_description(
                e["from_stage"], e["to_stage"]
            )
            stage = e["to_stage"]
            furthest = rules.furthest_stage_after(furthest, stage)
        assert stage == x["stage"], x["name"]
        assert furthest == x["furthest_stage"], x["name"]


def test_positions_are_0_to_n_in_each_stage():
    d = data()
    by = defaultdict(list)
    for x in d["deals"]:
        by[x["stage"]].append(x["position"])
    for stage, pos in by.items():
        assert sorted(pos) == list(range(len(pos))), stage


def test_same_seed_gives_same_data():
    assert seed.build(TODAY, NOW) == seed.build(TODAY, NOW)


def counts(path):
    with get_engine(path).connect() as c:
        return tuple(
            c.execute(sa.select(sa.func.count()).select_from(t)).scalar()
            for t in (organizations, contacts, deals, activities)
        )


def test_reset_twice_leaves_one_copy(tmp_path):
    path = tmp_path / "twice.db"
    seed.reset(path)
    first = counts(path)
    seed.reset(path)
    assert counts(path) == first
    assert first[0] == 25 and first[2] == 70


def test_reset_reaches_an_app_that_has_the_database_open(tmp_path):
    # The running app keeps its connections open while `npm run seed` runs. On Linux, a
    # deleted database file stays readable through them, so the reset must happen in place.
    path = tmp_path / "open.db"
    seed.reset(path)
    with get_engine(path).begin() as c:
        c.execute(
            sa.insert(organizations).values(name="Seed Me Away Ltd", created_at=NOW, updated_at=NOW)
        )
    app = sqlite3.connect(path)
    try:
        assert app.execute("SELECT count(*) FROM organizations").fetchone() == (26,)
        seed.reset(path)
        assert app.execute("SELECT count(*) FROM organizations").fetchone() == (25,)
    finally:
        app.close()


def test_database_with_data_is_not_reseeded_on_startup(tmp_path, monkeypatch):
    path = tmp_path / "startup.db"
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    prepare_database()  # new file: seeded
    assert counts(path)[0] == 25
    with get_engine(path).begin() as c:
        c.execute(sa.delete(organizations).where(organizations.c.id > 1))
    prepare_database()
    assert counts(path)[0] == 1
    assert migrate.current_revision(path) == "0001"
    assert config.db_path() == path
