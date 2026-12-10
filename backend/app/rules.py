"""The business rules BR-1 to BR-13 (spec §2.3) as pure functions.

The API services, the pipeline and the sample data all call these, so each rule
lives in one place. Nothing here touches the database.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from datetime import date, datetime

from .stages import CLOSED_STAGES, DEFAULT_PROBABILITY, OPEN_STAGES, STAGE_LABELS, STAGES

# Order used for furthest_stage (BR-13). Lost never raises it.
REACH_ORDER = ["new", "qualified", "proposal", "negotiation", "won"]


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


# BR-1 ---------------------------------------------------------------------
def default_probability(stage: str) -> int:
    return DEFAULT_PROBABILITY[stage]


def initial_probability(stage: str, given: int | None) -> int:
    """BR-1: a new deal takes its stage's default unless one is given."""
    return default_probability(stage) if given is None else given


# BR-2 ---------------------------------------------------------------------
def probability_after_update(
    old_stage: str, new_stage: str, current: int, given: int | None
) -> int:
    """BR-2: a stage change resets to the new default, unless the same request sets it."""
    if given is not None:
        return given
    if new_stage != old_stage:
        return default_probability(new_stage)
    return current


# BR-3 ---------------------------------------------------------------------
def close_date_after_stage_change(
    old_stage: str, new_stage: str, current: date | None, today: date
) -> date | None:
    """BR-3: moving into Won or Lost from any other stage sets the close date to today.

    Moving back to an open stage keeps the close date as it is.
    """
    if new_stage != old_stage and new_stage in CLOSED_STAGES:
        return today
    return current


# BR-4 ---------------------------------------------------------------------
def contact_to_make_customer(
    old_stage: str, new_stage: str, main_contact_id: int | None
) -> int | None:
    """BR-4: moving to Won makes the main contact a customer. Returns that contact's id."""
    if new_stage == "won" and old_stage != "won" and main_contact_id is not None:
        return main_contact_id
    return None


# BR-5 ---------------------------------------------------------------------
def stage_change_description(old_stage: str, new_stage: str) -> str:
    return f"Moved from {STAGE_LABELS[old_stage]} to {STAGE_LABELS[new_stage]}"


def stage_change_entry(
    deal_id: int, old_stage: str, new_stage: str, main_contact_id: int | None, at: datetime
) -> dict:
    """BR-5: the activity row recorded for every change of stage."""
    return {
        "type": "stage_change",
        "description": stage_change_description(old_stage, new_stage),
        "occurred_at": at,
        "contact_id": main_contact_id,
        "deal_id": deal_id,
        "follow_up_date": None,
        "done": False,
        "from_stage": old_stage,
        "to_stage": new_stage,
    }


# BR-6 ---------------------------------------------------------------------
def expected_revenue_cents(value_cents: int, probability: int) -> int:
    """BR-6: value × probability / 100, rounded to the nearest cent (half up)."""
    return (value_cents * probability + 50) // 100


@dataclass(frozen=True)
class Totals:
    count: int
    value_cents: int
    expected_cents: int


def sum_deals(deals: Iterable[Mapping]) -> Totals:
    """Totals over the given deals, whatever their stage (a column's own totals)."""
    count = value = expected = 0
    for d in deals:
        count += 1
        value += d["value_cents"]
        expected += expected_revenue_cents(d["value_cents"], d["probability"])
    return Totals(count, value, expected)


def open_totals(deals: Iterable[Mapping]) -> Totals:
    """BR-6: board totals count open deals only (New to Negotiation)."""
    return sum_deals(d for d in deals if is_open(d["stage"]))


# BR-7 ---------------------------------------------------------------------
def is_late(stage: str, close_date: date | None, today: date) -> bool:
    """BR-7: open and the close date is before today."""
    return is_open(stage) and close_date is not None and close_date < today


# BR-8 ---------------------------------------------------------------------
def move_card(
    columns: Mapping[str, Sequence[int]], deal_id: int, to_stage: str, index: int
) -> dict[str, list[int]]:
    """BR-8: take the deal out of its column and insert it at `index` in `to_stage`.

    `columns` maps each stage to its deal ids in position order. Returns the new
    order of every column; positions are the list indexes (0, 1, 2, … with no gaps).
    An index past the end puts the card at the end; a negative index at the top.
    """
    result = {s: [d for d in columns.get(s, []) if d != deal_id] for s in STAGES}
    target = result[to_stage]
    index = max(0, min(index, len(target)))
    target.insert(index, deal_id)
    return result


def find_stage(columns: Mapping[str, Sequence[int]], deal_id: int) -> str | None:
    for stage, ids in columns.items():
        if deal_id in ids:
            return stage
    return None


# BR-12 --------------------------------------------------------------------
def follow_up_group(follow_up_date: date | None, done: bool, today: date) -> str | None:
    """BR-12: 'overdue', 'today', 'upcoming', or None when not an open follow-up."""
    if follow_up_date is None or done:
        return None
    if follow_up_date < today:
        return "overdue"
    if follow_up_date == today:
        return "today"
    return "upcoming"


# BR-13 --------------------------------------------------------------------
def reach_rank(stage: str) -> int:
    return REACH_ORDER.index(stage) if stage in REACH_ORDER else -1


def furthest_stage_after(current: str | None, new_stage: str) -> str:
    """BR-13: moving to a later stage raises the furthest stage; going back doesn't lower it.

    Lost doesn't count as progress. A deal created at Lost has reached New.
    """
    base = current or "new"
    if new_stage == "lost":
        return base
    return new_stage if reach_rank(new_stage) > reach_rank(base) else base


def reached(furthest: str, stage: str) -> bool:
    """Has a deal whose furthest stage is `furthest` reached `stage`? Won reaches all."""
    return reach_rank(furthest) >= reach_rank(stage)


def funnel(deals: Iterable[Mapping]) -> list[dict]:
    """BR-13: value and count that reached each open stage, plus Won (deals now won)."""
    deals = list(deals)
    rows = []
    for stage in REACH_ORDER:
        if stage == "won":
            hit = [d for d in deals if d["stage"] == "won"]
        else:
            hit = [d for d in deals if reached(d["furthest_stage"], stage)]
        rows.append(
            {
                "stage": stage,
                "count": len(hit),
                "value_cents": sum(d["value_cents"] for d in hit),
            }
        )
    return rows
