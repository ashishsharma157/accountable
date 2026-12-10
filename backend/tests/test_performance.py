"""NFR-4: with the large data set, each call answers in under 300 ms."""

import time

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.seed_large import reset_large

# Coverage tracing slows every call; timing tests measure the app, not the tracer.
pytestmark = pytest.mark.no_cover


@pytest.fixture(scope="module")
def big(tmp_path_factory):
    import os

    path = tmp_path_factory.mktemp("perf") / "large.db"
    old = os.environ["ACCOUNTABLE_DB_PATH"]
    os.environ["ACCOUNTABLE_DB_PATH"] = str(path)
    reset_large(path)
    with TestClient(create_app()) as c:
        yield c
    os.environ["ACCOUNTABLE_DB_PATH"] = old


CALLS = [
    "/api/organizations",
    "/api/organizations?sort=open_value&dir=desc",
    "/api/organizations?q=group",
    "/api/contacts",
    "/api/contacts?q=chen&sort=organization",
    "/api/contacts?status=customer&page=40",
    "/api/contacts/status-counts?q=an",
    "/api/deals",
    "/api/deals?q=deal 1&sort=expected&dir=desc",
    "/api/deals?stage=open",
    "/api/pipeline",
    "/api/pipeline?q=renewal",
    "/api/pipeline/new?offset=50&limit=30",
    "/api/dashboard",
    "/api/follow-ups",
    "/api/search?q=an",
    "/api/search?q=harbour",
    "/api/contacts/42/activities",
    "/api/deals/42/activities",
]


@pytest.mark.parametrize("url", CALLS)
def test_under_300ms(big, url):
    big.get(url)  # warm up
    start = time.perf_counter()
    r = big.get(url)
    ms = (time.perf_counter() - start) * 1000
    assert r.status_code == 200, r.text
    assert ms < 300, f"{url} took {ms:.0f} ms"


def test_move_under_300ms(big):
    start = time.perf_counter()
    r = big.post("/api/deals/7/move", json={"stage": "proposal", "index": 3})
    assert r.status_code == 200
    assert (time.perf_counter() - start) * 1000 < 300


def test_follow_ups_show_all_is_complete(big):
    """The large set has hundreds of open follow-ups; "Show all" gets every one."""
    f = big.get("/api/follow-ups").json()
    assert f["overdue"]["count"] > 50
    for g in ("overdue", "today", "upcoming"):
        assert len(f[g]["items"]) == f[g]["count"]


def test_board_first_load_at_most_50_per_column(big):
    b = big.get("/api/pipeline").json()
    assert sum(c["count"] for c in b["columns"]) == 2000
    assert all(len(c["deals"]) <= 50 for c in b["columns"])
    assert any(c["count"] > 50 for c in b["columns"])
