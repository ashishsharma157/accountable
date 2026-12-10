import pytest

from app.stages import STAGES


def test_create_with_required_fields_only(api):
    d = api.deal(name="Acme renewal", stage="proposal", value_cents=1_250_000)
    assert d["probability"] == 50  # BR-1
    assert d["expected_revenue_cents"] == 625_000
    assert d["close_date"] is None and d["is_late"] is False
    assert d["furthest_stage"] == "proposal" and d["position"] == 0


def test_given_probability_kept(api):
    assert api.deal(probability=33)["probability"] == 33


@pytest.mark.parametrize(
    "body",
    [
        {"name": "", "stage": "new", "value_cents": 1},
        {"name": "A", "stage": "new", "value_cents": -1},
        {"name": "A", "stage": "new", "value_cents": 1, "probability": 101},
        {"name": "A", "stage": "new", "value_cents": 1, "probability": -1},
        {"name": "A", "stage": "maybe", "value_cents": 1},
        {"name": "A", "stage": "new"},
        {"name": "A", "stage": "new", "value_cents": 1, "main_contact_id": 999},
    ],
)
def test_validation(api, body):
    assert api.c.post("/api/deals", json=body).status_code == 422


def test_404(api):
    assert api.c.get("/api/deals/999").status_code == 404
    assert api.c.post("/api/deals/999/move", json={"stage": "new", "index": 0}).status_code == 404


def test_get_includes_names_and_late(api):
    o = api.org(name="Acme")
    c = api.contact(name="Ann")
    d = api.deal(organization_id=o["id"], main_contact_id=c["id"], close_date="2026-11-29")
    got = api.ok(api.c.get(f"/api/deals/{d['id']}"))
    assert got["organization_name"] == "Acme" and got["contact_name"] == "Ann"
    assert got["is_late"] is True  # today is 2026-11-30


def test_new_deal_goes_to_top_of_its_column(api):
    a = api.deal(name="A")
    b = api.deal(name="B")
    board = api.ok(api.c.get("/api/pipeline"))
    assert [d["name"] for d in board["columns"][0]["deals"]] == ["B", "A"]
    assert api.ok(api.c.get(f"/api/deals/{a['id']}"))["position"] == 1
    assert b["position"] == 0


def test_search_and_stage_filter(api):
    o = api.org(name="Brightline")
    c = api.contact(name="Zed Quinn")
    api.deal(name="Fleet tracking", organization_id=o["id"], stage="won")
    api.deal(name="Renewal", main_contact_id=c["id"], stage="proposal")
    api.deal(name="Other", stage="lost")
    names = lambda **p: sorted(
        i["name"] for i in api.ok(api.c.get("/api/deals", params=p))["items"]
    )
    assert names(q="fleet") == ["Fleet tracking"]
    assert names(q="bright") == ["Fleet tracking"]
    assert names(q="quinn") == ["Renewal"]
    assert names(stage="open") == ["Renewal"]
    assert names(stage="won") == ["Fleet tracking"]
    assert names(contact_id=c["id"]) == ["Renewal"]
    assert names(organization_id=o["id"]) == ["Fleet tracking"]
    assert api.c.get("/api/deals", params={"stage": "nope"}).status_code == 422


def test_every_sort_key_both_ways(api):
    api.deal(name="A", value_cents=300, probability=10, close_date="2026-12-01", stage="new")
    api.deal(name="B", value_cents=200, probability=90, close_date="2026-12-03", stage="proposal")
    api.deal(name="C", value_cents=100, probability=50, close_date="2026-12-02", stage="lost")
    for key in [
        "name",
        "organization",
        "contact",
        "stage",
        "value",
        "probability",
        "expected",
        "close_date",
    ]:
        asc = [i["name"] for i in api.ok(api.c.get("/api/deals", params={"sort": key}))["items"]]
        desc = [
            i["name"]
            for i in api.ok(api.c.get("/api/deals", params={"sort": key, "dir": "desc"}))["items"]
        ]
        assert sorted(asc) == ["A", "B", "C"]
        if key not in ("organization", "contact"):
            assert asc == list(reversed(desc)), key
    default = [i["name"] for i in api.ok(api.c.get("/api/deals"))["items"]]
    assert default == ["A", "C", "B"]  # close date, soonest first
    assert [
        i["name"] for i in api.ok(api.c.get("/api/deals", params={"sort": "expected"}))["items"]
    ] == ["A", "C", "B"]


def test_patch_with_stage_change_applies_rules(api):
    c = api.contact(name="Ann", status="qualified")
    other = api.deal(name="Already there", stage="won", main_contact_id=None)
    d = api.deal(
        name="Big",
        stage="negotiation",
        main_contact_id=c["id"],
        probability=60,
        close_date="2027-02-01",
    )
    got = api.ok(api.c.patch(f"/api/deals/{d['id']}", json={"stage": "won"}))
    assert got["probability"] == 100  # BR-2
    assert got["close_date"] == "2026-11-30"  # BR-3
    assert got["position"] == 0  # BR-8 top of the new column
    assert got["furthest_stage"] == "won"
    assert api.ok(api.c.get(f"/api/contacts/{c['id']}"))["status"] == "customer"  # BR-4
    assert api.ok(api.c.get(f"/api/deals/{other['id']}"))["position"] == 1
    tl = api.ok(api.c.get(f"/api/deals/{d['id']}/activities"))["items"]
    assert tl[0]["type"] == "stage_change"
    assert tl[0]["description"] == "Moved from Negotiation to Won"  # BR-5
    assert tl[0]["contact_id"] == c["id"]
    ctl = api.ok(api.c.get(f"/api/contacts/{c['id']}/activities"))["items"]
    assert ctl[0]["description"] == "Moved from Negotiation to Won"


def test_patch_stage_and_probability_together_keeps_probability(api):
    d = api.deal(stage="new")
    got = api.ok(
        api.c.patch(f"/api/deals/{d['id']}", json={"stage": "proposal", "probability": 42})
    )
    assert got["probability"] == 42


def test_patch_probability_only_is_kept_and_no_history(api):
    d = api.deal(stage="new")
    got = api.ok(api.c.patch(f"/api/deals/{d['id']}", json={"probability": 15, "name": "Renamed"}))
    assert got["probability"] == 15 and got["name"] == "Renamed"
    assert api.ok(api.c.get(f"/api/deals/{d['id']}/activities"))["total"] == 0


def test_reopen_keeps_close_date(api):
    d = api.deal(stage="new")
    api.ok(api.c.patch(f"/api/deals/{d['id']}", json={"stage": "lost"}))
    got = api.ok(api.c.patch(f"/api/deals/{d['id']}", json={"stage": "proposal"}))
    assert got["close_date"] == "2026-11-30" and got["probability"] == 50
    assert got["furthest_stage"] == "proposal"


def test_delete_impact_then_delete_keeps_activities(api):
    c = api.contact(name="Ann")
    d = api.deal(name="Gone", main_contact_id=c["id"])
    a = api.activity(deal_id=d["id"], contact_id=c["id"])
    b = api.activity(deal_id=d["id"])
    assert api.ok(api.c.get(f"/api/deals/{d['id']}/delete-impact")) == {
        "name": "Gone",
        "activities": 2,
    }
    api.ok(api.c.delete(f"/api/deals/{d['id']}"), 204)
    assert api.ok(api.c.get(f"/api/activities/{a['id']}"))["deal_id"] is None
    recent = api.ok(api.c.get("/api/dashboard"))["recent_activity"]
    ids = [r["id"] for r in recent]
    assert a["id"] in ids and b["id"] in ids  # BR-11: still in recent activity


def test_stages_listed():
    assert STAGES[-2:] == ["won", "lost"]


def test_form_style_patch_to_won_sets_close_date(api):
    """BR-3 from the deal form, which sends every field, including the unchanged close date."""
    d = api.deal(name="Form", stage="proposal", close_date="2027-02-01")
    body = {
        "name": "Form",
        "stage": "won",
        "value_cents": d["value_cents"],
        "close_date": "2027-02-01",
        "organization_id": None,
        "main_contact_id": None,
    }
    assert api.ok(api.c.patch(f"/api/deals/{d['id']}", json=body))["close_date"] == "2026-11-30"
    blank = api.deal(name="Blank", stage="new")
    body = {"stage": "lost", "close_date": None}
    assert api.ok(api.c.patch(f"/api/deals/{blank['id']}", json=body))["close_date"] == "2026-11-30"


def test_patch_to_won_with_a_new_close_date_keeps_it(api):
    d = api.deal(name="Given", stage="proposal", close_date="2027-02-01")
    got = api.ok(
        api.c.patch(f"/api/deals/{d['id']}", json={"stage": "won", "close_date": "2026-11-20"})
    )
    assert got["close_date"] == "2026-11-20"
