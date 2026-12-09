"""The six fixed pipeline stages (spec §2.2)."""

from __future__ import annotations

STAGES: list[str] = ["new", "qualified", "proposal", "negotiation", "won", "lost"]
OPEN_STAGES: list[str] = ["new", "qualified", "proposal", "negotiation"]
CLOSED_STAGES: list[str] = ["won", "lost"]
STAGE_LABELS: dict[str, str] = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}
DEFAULT_PROBABILITY: dict[str, int] = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}
CONTACT_STATUSES = ["lead", "qualified", "customer"]
ACTIVITY_TYPES = ["note", "call", "email", "stage_change"]
USER_ACTIVITY_TYPES = ["note", "call", "email"]
