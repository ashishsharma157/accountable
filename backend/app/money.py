"""Money is stored and sent as integer cents (spec §5)."""

from __future__ import annotations

from decimal import ROUND_HALF_UP, Decimal


def dollars_to_cents(dollars: float | int | str | Decimal) -> int:
    return int((Decimal(str(dollars)) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def cents_to_dollars(cents: int) -> Decimal:
    return (Decimal(cents) / 100).quantize(Decimal("0.01"))
