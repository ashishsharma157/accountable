"""All "today" and "now" logic goes through here (risk 6).

ACCOUNTABLE_TODAY=YYYY-MM-DD fixes today's date (tests only). `now()` keeps the
real time of day but moves it onto the fixed date, so ordering by time still works.
"""

from __future__ import annotations

import os
from datetime import date, datetime

_override_today: date | None = None


def set_today(value: date | None) -> None:
    """Override today in-process (tests)."""
    global _override_today
    _override_today = value


def today() -> date:
    if _override_today is not None:
        return _override_today
    raw = os.environ.get("ACCOUNTABLE_TODAY")
    if raw:
        return date.fromisoformat(raw)
    return date.today()


def now() -> datetime:
    real = datetime.now().replace(microsecond=0)
    t = today()
    if t != real.date():
        return datetime.combine(t, real.time())
    return real
