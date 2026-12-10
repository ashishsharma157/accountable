"""A small hand-built data set where every figure is known. Today is 2026-11-30."""

import pytest


@pytest.fixture()
def data(api):
    c = api.contact(name="Ann", status="qualified")
    ids = {}
    for name, stage, value, close in [
        ("A", "won", 1000, "2026-11-05"),  # this month
        ("B", "won", 500, "2026-10-10"),  # last month
        ("C", "won", 300, "2025-12-15"),  # 11 months back, first month of the chart
        ("D", "won", 999, "2025-11-15"),  # outside the 12 months
        ("E", "lost", 200, "2026-11-02"),
        ("N1", "new", 1000, None),
        ("Q", "qualified", 2000, None),
    ]:
        ids[name] = api.deal(name=name, stage=stage, value_cents=value, close_date=close)["id"]
    ids["NG"] = api.deal(name="NG", stage="negotiation", value_cents=4000, main_contact_id=c["id"])[
        "id"
    ]
    for due, done in [
        ("2026-11-28", False),
        ("2026-11-30", False),
        ("2026-12-05", False),
        ("2026-12-20", False),
        ("2026-11-01", True),
    ]:
        api.activity(
            contact_id=c["id"],
            description=f"fu {due}",
            follow_up_date=due,
            done=done,
            occurred_at="2026-11-01T09:00:00",
        )
    api.ids = ids
    api.contact_id = c["id"]
    return api


def get(api):
    return api.ok(api.c.get("/api/dashboard"))


def test_kpis(data):
    k = get(data)["kpis"]
    assert k["revenue_won_this_month_cents"] == 1000
    assert k["revenue_won_last_month_cents"] == 500
    assert k["deals_won_this_month"] == 1 and k["deals_won_last_month"] == 1
    assert k["open_pipeline_cents"] == 7000 and k["open_deal_count"] == 3
    assert k["expected_revenue_cents"] == 100 + 500 + 3000
    assert k["negotiation_value_cents"] == 4000
    assert k["overdue_follow_ups"] == 1


def test_monthly_series(data):
    d = get(data)
    rev = d["revenue_by_month"]
    assert len(rev) == 12 and rev[0]["month"] == "2025-12" and rev[-1]["month"] == "2026-11"
    assert rev[0] == {"month": "2025-12", "value_cents": 300, "count": 1}
    assert rev[-1]["value_cents"] == 1000 and rev[-2]["value_cents"] == 500
    assert sum(r["value_cents"] for r in rev) == 1800  # D is outside
    closed = d["closed_by_month"]
    assert closed[-1] == {
        "month": "2026-11",
        "won_count": 1,
        "won_value_cents": 1000,
        "lost_count": 1,
        "lost_value_cents": 200,
    }


def test_funnel(data):
    f = {r["stage"]: (r["count"], r["value_cents"]) for r in get(data)["funnel"]}
    assert f == {
        "new": (8, 9999),
        "qualified": (6, 8799),
        "proposal": (5, 6799),
        "negotiation": (5, 6799),
        "won": (4, 2799),
    }


def test_open_by_stage(data):
    rows = [
        (r["stage"], r["count"], r["value_cents"], r["expected_cents"])
        for r in get(data)["open_by_stage"]
    ]
    assert rows == [
        ("new", 1, 1000, 100),
        ("qualified", 1, 2000, 500),
        ("proposal", 0, 0, 0),
        ("negotiation", 1, 4000, 3000),
    ]


def test_follow_up_groups(data):
    fu = get(data)["follow_ups"]
    assert [i["description"] for i in fu["overdue"]["items"]] == ["fu 2026-11-28"]
    assert [i["description"] for i in fu["today"]["items"]] == ["fu 2026-11-30"]
    assert [i["description"] for i in fu["upcoming"]["items"]] == [
        "fu 2026-12-05"
    ]  # 12-20 is past 14 days
    assert (fu["overdue"]["count"], fu["today"]["count"], fu["upcoming"]["count"]) == (1, 1, 1)


def test_recent_activity_is_15_latest(api):
    c = api.contact()
    for i in range(20):
        api.activity(
            contact_id=c["id"], description=f"a{i:02d}", occurred_at=f"2026-11-{i + 1:02d}T10:00:00"
        )
    recent = get(api)["recent_activity"]
    assert [r["description"] for r in recent] == [f"a{i:02d}" for i in range(19, 4, -1)]


def test_winning_a_deal_and_adding_a_follow_up_change_the_figures(data):
    before = get(data)
    data.ok(data.c.post(f"/api/deals/{data.ids['NG']}/move", json={"stage": "won", "index": 0}))
    data.activity(contact_id=data.contact_id, follow_up_date="2026-11-30")
    after = get(data)
    kb, ka = before["kpis"], after["kpis"]
    assert ka["revenue_won_this_month_cents"] == kb["revenue_won_this_month_cents"] + 4000
    assert ka["deals_won_this_month"] == kb["deals_won_this_month"] + 1
    assert ka["open_pipeline_cents"] == kb["open_pipeline_cents"] - 4000
    assert ka["open_deal_count"] == 2
    assert after["follow_ups"]["today"]["count"] == before["follow_ups"]["today"]["count"] + 1
    assert after["recent_activity"][0]["type"] in ("note", "stage_change")
    assert any(
        r["description"] == "Moved from Negotiation to Won" for r in after["recent_activity"]
    )


def test_follow_ups_show_all_returns_every_item(api):
    """R-DASH-6: the dashboard lists the first 50 per group; /api/follow-ups lists them all."""
    c = api.contact(name="Many")
    for i in range(55):
        api.activity(contact_id=c["id"], description=f"late {i}", follow_up_date="2026-11-01")
    dash = get(api)["follow_ups"]["overdue"]
    assert dash["count"] == 55 and len(dash["items"]) == 50
    full = api.ok(api.c.get("/api/follow-ups"))
    assert full["overdue"]["count"] == 55 and len(full["overdue"]["items"]) == 55
    assert set(full) == {"overdue", "today", "upcoming"}
