"""Sample data (spec §11), from a fixed random seed with dates relative to today.

`python -m app.seed` (what `npm run seed` runs) deletes the database and creates
it again with the sample data. The rows are built with rules.py, so stage
history, furthest stages, probabilities and customers follow the same rules as the API.
"""

from __future__ import annotations

import random
import sys
from calendar import monthrange
from datetime import date, datetime, time, timedelta
from itertools import pairwise
from pathlib import Path
from typing import Any

import sqlalchemy as sa
from sqlalchemy.engine import Connection

from . import clock, config, migrate, rules
from .db import activities, contacts, deals, dispose_engine, get_engine, organizations
from .stages import OPEN_STAGES

SEED = 20261208

ORGS = [
    ("Brightline Logistics", "logistics", "brightline-logistics.com"),
    ("Harbourview Freight", "logistics", "harbourviewfreight.com"),
    ("Kestrel Couriers", "logistics", "kestrelcouriers.com"),
    ("Northgate Health", "healthcare", "northgatehealth.org"),
    ("Willowbank Clinics", "healthcare", "willowbankclinics.com"),
    ("Meridian Dental Group", "healthcare", "meridiandental.com"),
    ("Copperleaf Software", "software", "copperleaf.io"),
    ("Tallis Analytics", "software", "tallisanalytics.com"),
    ("Juniper Stack", "software", "juniperstack.dev"),
    ("Ironvale Manufacturing", "manufacturing", "ironvale.com"),
    ("Petrel Plastics", "manufacturing", "petrelplastics.com"),
    ("Ostrander Tooling", "manufacturing", "ostrandertooling.com"),
    ("Fernhill Outfitters", "retail", "fernhilloutfitters.com"),
    ("Saltmarsh Home", "retail", "saltmarshhome.com"),
    ("Lumen & Oak", "retail", "lumenandoak.com"),
    ("Granite Ridge Capital", "finance", "graniteridgecap.com"),
    ("Bellwether Credit Union", "finance", "bellwethercu.org"),
    ("Ashcombe Insurance", "finance", "ashcombeins.com"),
    ("Riverside Academy Trust", "education", "riversideacademy.org"),
    ("Clearwater College", "education", "clearwatercollege.edu"),
    ("Summit Learning Labs", "education", "summitlearninglabs.com"),
    ("Driftwood Hotels", "hospitality", "driftwoodhotels.com"),
    ("Marigold Kitchen Co.", "hospitality", "marigoldkitchen.co"),
    ("Pemberton Energy", "energy", "pembertonenergy.com"),
    ("Quayside Property", "real estate", "quaysideproperty.com"),
]

ORG_NOTES = [
    "Renews contracts each April. Procurement wants three quotes.",
    "Prefers calls to email. Finance signs off anything over $50k.",
    "Expanding to two new sites next year.",
    "Met at the regional trade show in March.",
    "Long-standing customer; very responsive.",
    None,
    None,
]

FIRST = [
    "Amara",
    "Ben",
    "Chloe",
    "Daniel",
    "Elena",
    "Farah",
    "George",
    "Hannah",
    "Isaac",
    "Jade",
    "Kieran",
    "Leila",
    "Marcus",
    "Nina",
    "Owen",
    "Priya",
    "Quinn",
    "Rosa",
    "Samuel",
    "Tara",
    "Usman",
    "Vera",
    "William",
    "Ximena",
    "Yusuf",
    "Zoe",
    "Aidan",
    "Bella",
    "Callum",
    "Dina",
    "Ethan",
    "Freya",
    "Gavin",
    "Hiro",
    "Ines",
    "Jonah",
    "Kara",
    "Liam",
    "Maya",
    "Noah",
]
LAST = [
    "Adeyemi",
    "Brennan",
    "Castillo",
    "Dubois",
    "Ellison",
    "Fischer",
    "Gallagher",
    "Hartley",
    "Ibrahim",
    "Jensen",
    "Kowalski",
    "Lindqvist",
    "Moreau",
    "Nakamura",
    "O'Connell",
    "Patel",
    "Quintero",
    "Rahman",
    "Sorensen",
    "Thornton",
    "Underwood",
    "Varga",
    "Whitfield",
    "Xu",
    "Yilmaz",
    "Zielinski",
    "Abbott",
    "Barlow",
    "Chen",
    "Delgado",
]
TITLES = [
    "Operations Director",
    "Head of Procurement",
    "Finance Manager",
    "Chief Executive",
    "IT Manager",
    "Office Manager",
    "Purchasing Lead",
    "Facilities Manager",
    "Head of Sales",
    "Chief Operating Officer",
    "Project Manager",
    "Practice Manager",
    None,
]
PRODUCTS = [
    "renewal",
    "fleet tracking",
    "annual support",
    "pilot",
    "site licence",
    "expansion",
    "onboarding package",
    "training",
    "data migration",
    "hardware refresh",
    "consulting",
    "integration",
    "multi-site rollout",
    "upgrade",
]
NOTE_TEXT = [
    "Shared pricing for the next phase.",
    "Asked for references from similar customers.",
    "Budget confirmed for Q1.",
    "Waiting on legal review of the contract.",
    "Discussed rollout timeline.",
    "Needs sign-off from the finance team.",
    "Interested in the training add-on.",
    "Sent case study and product sheet.",
]
CALL_TEXT = [
    "Intro call about current setup.",
    "Follow-up call on the proposal.",
    "Call to walk through the demo.",
    "Checked in on the pilot results.",
    "Call with procurement on terms.",
    "Quick call about delivery dates.",
]
EMAIL_TEXT = [
    "Emailed the revised quote.",
    "Sent meeting notes and next steps.",
    "Replied with answers on security questions.",
    "Emailed the contract for signature.",
    "Sent a reminder about the renewal date.",
    "Shared the onboarding plan.",
]
TEXT = {"note": NOTE_TEXT, "call": CALL_TEXT, "email": EMAIL_TEXT}

# Open deals by stage and the closed counts (spec §11; 12 Lost so every month has one).
OPEN_COUNTS = {"new": 10, "qualified": 10, "proposal": 10, "negotiation": 8}
WON_COUNT = 20
LOST_COUNT = 12
USER_ACTIVITY_COUNT = 300


def months_back(today: date, n: int) -> tuple[date, date]:
    """First and last usable day of the month n months before today's month."""
    y, m = today.year, today.month - n
    while m <= 0:
        m += 12
        y -= 1
    first = date(y, m, 1)
    last = date(y, m, monthrange(y, m)[1])
    if n == 0:
        last = today
    return first, last


def _rand_date(rng: random.Random, start: date, end: date) -> date:
    return start + timedelta(days=rng.randint(0, max(0, (end - start).days)))


def _at(d: date, rng: random.Random, now: datetime) -> datetime:
    t = datetime.combine(d, time(rng.randint(8, 17), rng.choice([0, 10, 15, 20, 30, 40, 45, 50])))
    return max(datetime.combine(d, time.min), min(t, now))


def _path_to(stage: str, furthest: str, rng: random.Random) -> list[str]:
    """Stages a deal passed through, from New to its current stage."""
    climb = rules.REACH_ORDER[: rules.REACH_ORDER.index(furthest) + 1]
    # Sometimes skip Qualified on the way up, never the first or last step.
    if len(climb) > 3 and rng.random() < 0.2:
        climb = [s for s in climb if s != "qualified"]
    path = list(climb)
    if stage == "lost" or rules.reach_rank(stage) < rules.reach_rank(furthest):
        path.append(stage)
    return path


Row = dict[str, Any]


def build(today: date, now: datetime, seed: int = SEED) -> dict[str, list[Row]]:
    rng = random.Random(seed)
    orgs = _build_organizations(rng, now)
    cons = _build_contacts(rng, now)
    deal_rows, history = _build_deals(rng, today, now, _plan_deals(rng, today), cons)
    _assign_positions(rng, deal_rows)
    acts = _build_user_activities(rng, now, deal_rows, cons)
    _add_follow_ups(rng, today, now, acts)
    all_acts = _number_activities(acts + history)
    return {"organizations": orgs, "contacts": cons, "deals": deal_rows, "activities": all_acts}


def _build_organizations(rng: random.Random, now: datetime) -> list[Row]:
    orgs = []
    for i, (name, industry, domain) in enumerate(ORGS, start=1):
        created = now - timedelta(days=rng.randint(200, 400))
        orgs.append(
            {
                "id": i,
                "name": name,
                "industry": industry,
                "website": f"https://{domain}",
                "notes": rng.choice(ORG_NOTES),
                "created_at": created,
                "updated_at": created,
            }
        )
    return orgs


def _build_contacts(rng: random.Random, now: datetime) -> list[Row]:
    statuses = ["lead"] * 50 + ["qualified"] * 35 + ["customer"] * 35
    rng.shuffle(statuses)
    people: set[tuple[str, str]] = set()
    cons = []
    for i, status in enumerate(statuses, start=1):
        first, last = _unique_person(rng, people)
        org_id = None if i % 12 == 0 else rng.randint(1, len(ORGS))
        handle = f"{first}.{last}".lower().replace("'", "")
        domain = ORGS[org_id - 1][2] if org_id else "mailbox.example"
        created = now - timedelta(days=rng.randint(30, 360))
        cons.append(
            {
                "id": i,
                "name": f"{first} {last}",
                "email": f"{handle}@{domain}",
                "phone": f"+1 (555) {rng.randint(200, 989):03d}-{rng.randint(0, 9999):04d}",
                "job_title": rng.choice(TITLES),
                "organization_id": org_id,
                "status": status,
                "created_at": created,
                "updated_at": created,
            }
        )
    return cons


def _unique_person(rng: random.Random, people: set[tuple[str, str]]) -> tuple[str, str]:
    while True:
        person = rng.choice(FIRST), rng.choice(LAST)
        if person not in people:
            people.add(person)
            return person


def _plan_deals(rng: random.Random, today: date) -> list[Row]:
    """Each deal's stage, close date and furthest stage."""
    plans: list[Row] = [{"stage": stage} for stage, n in OPEN_COUNTS.items() for _ in range(n)]
    # 5 open deals running late (spread across stages).
    late_idx = [0, 12, 22, 31, 36]
    for i, p in enumerate(plans):
        if i in late_idx:
            p["close_date"] = today - timedelta(days=rng.randint(1, 25))
        else:
            p["close_date"] = today + timedelta(days=rng.randint(1, 120))
        # A few deals went back a stage; their furthest stage stays higher (BR-13).
        if p["stage"] != "negotiation" and i % 7 == 3:
            p["furthest"] = OPEN_STAGES[OPEN_STAGES.index(p["stage"]) + 1]
        else:
            p["furthest"] = p["stage"]

    won_months = list(range(12)) + [0, 0, 1, 2, 4, 6, 8, 10]
    for m in won_months:
        first, last = months_back(today, m)
        plans.append(
            {"stage": "won", "close_date": _rand_date(rng, first, last), "furthest": "won"}
        )
    for m in range(LOST_COUNT):
        first, last = months_back(today, m)
        plans.append(
            {
                "stage": "lost",
                "close_date": _rand_date(rng, first, last),
                "furthest": rng.choice(OPEN_STAGES),
            }
        )
    return plans


def _build_deals(
    rng: random.Random, today: date, now: datetime, plans: list[Row], cons: list[Row]
) -> tuple[list[Row], list[Row]]:
    """The deal rows, and the stage-change activities of their history."""
    customers = [c for c in cons if c["status"] == "customer"]
    others = [c for c in cons if c["status"] != "customer"]
    won_contacts = rng.sample(customers, WON_COUNT)
    deal_rows: list[Row] = []
    history: list[Row] = []
    used_names: set[str] = set()
    for i, p in enumerate(plans, start=1):
        if p["stage"] == "won":
            contact = won_contacts.pop()
        elif i % 17 == 5:
            contact = None  # a few deals with no main contact
        else:
            contact = rng.choice(others + customers[:5])
        contact_id = contact["id"] if contact else None
        org_id = _deal_organization(rng, i, contact)
        name = _unique_deal_name(rng, _org_label(org_id, contact), used_names)
        value = rng.randint(4, 360) * 500 * 100  # $2,000 to $180,000 in cents
        stage = p["stage"]
        prob = _probability(rng, i, stage)
        path = _path_to(stage, p["furthest"], rng)
        start, end = _deal_timespan(rng, now, stage, p["close_date"])
        changes = _stage_changes(rng, now, i, contact_id, path, p["close_date"], start, end)
        history.extend(changes)
        deal_rows.append(
            {
                "id": i,
                "name": name,
                "organization_id": org_id,
                "main_contact_id": contact_id,
                "stage": stage,
                "value_cents": value,
                "probability": prob,
                "close_date": p["close_date"],
                "position": 0,
                "furthest_stage": _furthest_reached(changes),
                "created_at": start.replace(microsecond=0),
                "updated_at": end.replace(microsecond=0),
            }
        )
    return deal_rows, history


def _deal_organization(rng: random.Random, i: int, contact: Row | None) -> int | None:
    org_id = contact["organization_id"] if contact else rng.randint(1, len(ORGS))
    if contact and org_id is None and i % 2:
        org_id = rng.randint(1, len(ORGS))
    return org_id


def _org_label(org_id: int | None, contact: Row | None) -> str:
    """The word a deal's name starts with: its organization's, else its contact's surname."""
    if org_id:
        return ORGS[org_id - 1][0].split()[0]
    if contact is None:
        raise ValueError("a deal needs an organization or a contact")
    return contact["name"].split()[1]


def _unique_deal_name(rng: random.Random, org_label: str, used_names: set[str]) -> str:
    while True:
        name = f"{org_label} {rng.choice(PRODUCTS)}"
        if name not in used_names:
            used_names.add(name)
            return name


def _probability(rng: random.Random, i: int, stage: str) -> int:
    prob = rules.default_probability(stage)
    if stage in OPEN_STAGES and i % 9 == 4:
        prob = max(5, min(95, prob + rng.choice([-10, -5, 5, 15])))  # hand-set
    return prob


def _deal_timespan(
    rng: random.Random, now: datetime, stage: str, close_date: date
) -> tuple[datetime, datetime]:
    """When a deal was created and when it last changed."""
    if stage in ("won", "lost"):
        end = datetime.combine(close_date, time(rng.randint(9, 16), 0))
        start = end - timedelta(days=rng.randint(20, 110))
    else:
        end = now - timedelta(days=rng.randint(0, 12), hours=rng.randint(1, 8))
        start = end - timedelta(days=rng.randint(15, 140))
    end = min(end, now)
    return min(start, end), end


def _stage_changes(
    rng: random.Random,
    now: datetime,
    deal_id: int,
    contact_id: int | None,
    path: list[str],
    close_date: date,
    start: datetime,
    end: datetime,
) -> list[Row]:
    """One stage-change activity per step along the path, spread between start and end."""
    steps = len(path) - 1
    times = sorted(start + (end - start) * rng.random() for _ in range(steps))
    if steps:
        times[-1] = end
    changes = []
    for (old, new), at in zip(pairwise(path), times, strict=True):
        if new in ("won", "lost"):
            at = max(datetime.combine(close_date, time.min), min(at, now))
        changes.append(
            rules.stage_change_entry(deal_id, old, new, contact_id, at.replace(microsecond=0))
        )
    return changes


def _furthest_reached(changes: list[Row]) -> str:
    furthest = "new"
    for change in changes:
        furthest = rules.furthest_stage_after(furthest, change["to_stage"])
    return furthest


def _assign_positions(rng: random.Random, deal_rows: list[Row]) -> None:
    """Positions 0..n per stage (BR-8): open columns shuffled, closed newest first."""
    for stage in rules.REACH_ORDER + ["lost"]:
        col = [d for d in deal_rows if d["stage"] == stage]
        if stage in OPEN_STAGES:
            rng.shuffle(col)
        else:
            col.sort(key=lambda d: d["close_date"], reverse=True)
        for pos, d in enumerate(col):
            d["position"] = pos


def _build_user_activities(
    rng: random.Random, now: datetime, deal_rows: list[Row], cons: list[Row]
) -> list[Row]:
    acts: list[Row] = []
    for _ in range(USER_ACTIVITY_COUNT):
        kind = rng.choice(["note", "call", "email"])
        roll = rng.random()
        deal = rng.choice(deal_rows) if roll < 0.6 else None
        if deal and roll < 0.4 and deal["main_contact_id"]:
            contact_id = deal["main_contact_id"]
        elif deal:
            contact_id = None
        else:
            contact_id = rng.choice(cons)["id"]
        if deal is None and contact_id is None:
            contact_id = rng.choice(cons)["id"]
        day = (now - timedelta(days=rng.randint(0, 180))).date()
        at = datetime.combine(day, time(rng.randint(8, 17), rng.randint(0, 59)))
        acts.append(
            {
                "type": kind,
                "description": rng.choice(TEXT[kind]),
                "occurred_at": min(at, now).replace(microsecond=0),
                "contact_id": contact_id,
                "deal_id": deal["id"] if deal else None,
                "follow_up_date": None,
                "done": False,
                "from_stage": None,
                "to_stage": None,
            }
        )
    return acts


def _add_follow_ups(rng: random.Random, today: date, now: datetime, acts: list[Row]) -> None:
    """6 overdue, 3 today, 16 upcoming (next 14 days), 20 done."""
    offsets = (
        [-rng.randint(1, 12) for _ in range(6)]
        + [0, 0, 0]
        + [rng.randint(1, 14) for _ in range(16)]
    )
    chosen = rng.sample(range(len(acts)), len(offsets) + 20)
    for k, idx in enumerate(chosen):
        a = acts[idx]
        if k < len(offsets):
            due = today + timedelta(days=offsets[k])
            done = False
        else:
            due = today - timedelta(days=rng.randint(1, 60))
            done = True
        a["follow_up_date"] = due
        a["done"] = done
        latest = min(now, datetime.combine(min(due, today) - timedelta(days=1), time(17, 0)))
        if a["occurred_at"] > latest:
            a["occurred_at"] = latest - timedelta(days=rng.randint(0, 6), hours=rng.randint(0, 7))
        a["occurred_at"] = a["occurred_at"].replace(microsecond=0)


def _number_activities(acts: list[Row]) -> list[Row]:
    """All activities in time order, with ids and timestamps."""
    ordered = sorted(acts, key=lambda a: a["occurred_at"])
    for i, a in enumerate(ordered, start=1):
        a["id"] = i
        a["created_at"] = a["occurred_at"]
        a["updated_at"] = a["occurred_at"]
    return ordered


def clear(conn: Connection) -> None:
    for t in (activities, deals, contacts, organizations):
        conn.execute(sa.delete(t))


def load(conn: Connection, data: dict[str, list[Row]]) -> None:
    for table, key in (
        (organizations, "organizations"),
        (contacts, "contacts"),
        (deals, "deals"),
        (activities, "activities"),
    ):
        rows = data[key]
        for i in range(0, len(rows), 500):
            conn.execute(sa.insert(table), rows[i : i + 500])


def seed(path: Path | None = None) -> None:
    """Replace whatever is in the database with the sample data."""
    with get_engine(path).begin() as conn:
        clear(conn)
        load(conn, build(clock.today(), clock.now()))


def reset(path: Path | None = None) -> None:
    """`npm run seed`: delete the database file, recreate it, load the sample data."""
    path = path or config.db_path()
    dispose_engine(path)
    for f in (path, Path(f"{path}-wal"), Path(f"{path}-shm")):
        try:
            f.unlink(missing_ok=True)
        except PermissionError:
            # The app has the file open (Windows). Empty it in place instead.
            pass
    migrate.upgrade(path)
    seed(path)


def has_data(path: Path | None = None) -> bool:
    with get_engine(path).connect() as conn:
        return conn.execute(sa.select(sa.func.count()).select_from(organizations)).scalar_one() > 0


def main(argv: list[str]) -> int:
    path = config.db_path()
    if "--large" in argv:
        from .seed_large import reset_large

        reset_large(path)
        print(f"Loaded the large data set into {path}")
        return 0
    reset(path)
    print(f"Sample data loaded into {path}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
