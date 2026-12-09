from datetime import date

import pytest

from app import clock, config


def test_meta_lists_six_stages_with_default_probabilities(client):
    body = client.get("/api/meta").json()
    assert [(s["key"], s["default_probability"]) for s in body["stages"]] == [
        ("new", 10),
        ("qualified", 25),
        ("proposal", 50),
        ("negotiation", 75),
        ("won", 100),
        ("lost", 0),
    ]
    assert [s["open"] for s in body["stages"]] == [True] * 4 + [False] * 2


def test_meta_today_comes_from_accountable_today(client, monkeypatch):
    assert client.get("/api/meta").json()["today"] == "2026-11-30"
    monkeypatch.setenv("ACCOUNTABLE_TODAY", "2027-01-31")
    assert client.get("/api/meta").json()["today"] == "2027-01-31"
    assert clock.now().date() == date(2027, 1, 31)


def test_guard_refuses_real_database():
    with pytest.raises(RuntimeError):
        config.refuse_real_db(config.DEFAULT_DB_PATH)
    config.refuse_real_db(config.db_path())  # the test database is fine
    assert not config.is_real_db(config.db_path())
