"""A large data set for the performance tests only (NFR-4): 1,000 organizations,
5,000 contacts, 2,000 deals and 20,000 activities."""

from __future__ import annotations

import random
from datetime import date, datetime, timedelta
from pathlib import Path

from . import clock, config, migrate, rules
from .db import dispose_engine, get_engine
from .seed import FIRST, LAST, ORGS, PRODUCTS, TEXT, TITLES, clear, load
from .stages import OPEN_STAGES, STAGES


def build_large(today: date, now: datetime, seed: int = 7) -> dict[str, list[dict]]:
    rng = random.Random(seed)
    industries = sorted({o[1] for o in ORGS})
    orgs = [
        {
            "id": i,
            "name": f"{rng.choice(LAST)} {rng.choice(['Group', 'Partners', 'Systems', 'Holdings', 'Works', 'Labs'])} {i}",
            "industry": rng.choice(industries),
            "website": f"https://org{i}.example.com",
            "notes": None,
            "created_at": now,
            "updated_at": now,
        }
        for i in range(1, 1001)
    ]
    cons = []
    for i in range(1, 5001):
        first, last = rng.choice(FIRST), rng.choice(LAST)
        org = rng.randint(1, 1000) if i % 10 else None
        cons.append(
            {
                "id": i,
                "name": f"{first} {last}",
                "email": f"{first}.{last}{i}@org{org or 0}.example.com".lower().replace("'", ""),
                "phone": f"+1 (555) {rng.randint(200, 989)}-{rng.randint(0, 9999):04d}",
                "job_title": rng.choice(TITLES),
                "organization_id": org,
                "status": rng.choice(["lead", "qualified", "customer"]),
                "created_at": now,
                "updated_at": now,
            }
        )
    deal_rows = []
    pos = {s: 0 for s in STAGES}
    for i in range(1, 2001):
        stage = rng.choice(STAGES)
        contact = rng.choice(cons)
        close = today + timedelta(days=rng.randint(-200, 120))
        if stage not in OPEN_STAGES:
            close = min(close, today)
        deal_rows.append(
            {
                "id": i,
                "name": f"Deal {i} {rng.choice(PRODUCTS)}",
                "organization_id": contact["organization_id"],
                "main_contact_id": contact["id"],
                "stage": stage,
                "value_cents": rng.randint(4, 360) * 50_000,
                "probability": rules.default_probability(stage),
                "close_date": close,
                "position": pos[stage],
                "furthest_stage": rules.furthest_stage_after(None, stage),
                "created_at": now,
                "updated_at": now,
            }
        )
        pos[stage] += 1
    acts = []
    for i in range(1, 20001):
        kind = rng.choice(["note", "call", "email"])
        at = now - timedelta(minutes=rng.randint(0, 60 * 24 * 365))
        due = today + timedelta(days=rng.randint(-20, 20)) if i % 8 == 0 else None
        acts.append(
            {
                "id": i,
                "type": kind,
                "description": rng.choice(TEXT[kind]),
                "occurred_at": at,
                "contact_id": rng.randint(1, 5000),
                "deal_id": rng.randint(1, 2000) if i % 2 else None,
                "follow_up_date": due,
                "done": bool(due and i % 3 == 0),
                "from_stage": None,
                "to_stage": None,
                "created_at": at,
                "updated_at": at,
            }
        )
    return {"organizations": orgs, "contacts": cons, "deals": deal_rows, "activities": acts}


def reset_large(path: Path | None = None) -> None:
    path = path or config.db_path()
    dispose_engine(path)
    migrate.upgrade(path)
    with get_engine(path).begin() as conn:
        clear(conn)
        load(conn, build_large(clock.today(), clock.now()))
