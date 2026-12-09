import os
import tempfile
from pathlib import Path

import pytest

# A temporary database for the whole session, set before the app is imported (NFR-8).
_tmpdir = tempfile.mkdtemp(prefix="accountable-test-")
os.environ["ACCOUNTABLE_DB_PATH"] = str(Path(_tmpdir) / "test.db")
os.environ["ACCOUNTABLE_TODAY"] = "2026-11-30"

from app import config  # noqa: E402

config.refuse_real_db(config.db_path())

from fastapi.testclient import TestClient  # noqa: E402

from app.main import create_app  # noqa: E402


@pytest.fixture()
def client():
    with TestClient(create_app()) as c:
        yield c


from app import clock  # noqa: E402
from app import seed as seed_module  # noqa: E402
from app.db import get_engine  # noqa: E402


@pytest.fixture()
def empty(client):
    """A client on an empty database."""
    with get_engine().begin() as conn:
        seed_module.clear(conn)
    return client


@pytest.fixture()
def seeded(client):
    """A client on a freshly seeded database."""
    seed_module.seed()
    return client


@pytest.fixture(autouse=True)
def _reset_clock():
    clock.set_today(None)
    yield
    clock.set_today(None)


class Api:
    def __init__(self, client):
        self.c = client

    def ok(self, resp, code=200):
        assert resp.status_code == code, resp.text
        return resp.json() if resp.content else None

    def org(self, **kw):
        return self.ok(self.c.post("/api/organizations", json={"name": "Org", **kw}), 201)

    def contact(self, **kw):
        return self.ok(self.c.post("/api/contacts", json={"name": "Person", **kw}), 201)

    def deal(self, **kw):
        body = {"name": "Deal", "stage": "new", "value_cents": 100_000, **kw}
        return self.ok(self.c.post("/api/deals", json=body), 201)

    def activity(self, **kw):
        body = {"type": "note", "description": "Hello", **kw}
        return self.ok(self.c.post("/api/activities", json=body), 201)


@pytest.fixture()
def api(empty):
    return Api(empty)
