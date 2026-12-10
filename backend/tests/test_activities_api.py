import pytest


def test_create_defaults(api):
    c = api.contact()
    a = api.activity(contact_id=c["id"])
    assert a["occurred_at"].startswith("2026-11-30")
    assert a["done"] is False and a["follow_up_date"] is None


@pytest.mark.parametrize(
    "body",
    [
        {"type": "note", "description": "x"},  # no contact or deal
        {"type": "note", "description": " ", "contact_id": 1},
        {"type": "stage_change", "description": "x", "contact_id": 1},
        {"type": "fax", "description": "x", "contact_id": 1},
        {"type": "note", "description": "x", "deal_id": 999},
    ],
)
def test_validation(api, body):
    api.contact()
    assert api.c.post("/api/activities", json=body).status_code == 422


def test_timelines_newest_first_by_occurred_at_then_id(api):
    c = api.contact()
    d = api.deal(main_contact_id=c["id"])
    a1 = api.activity(contact_id=c["id"], description="old", occurred_at="2026-10-01T09:00:00")
    a2 = api.activity(
        contact_id=c["id"],
        deal_id=d["id"],
        description="same time 1",
        occurred_at="2026-11-01T09:00:00",
    )
    a3 = api.activity(
        contact_id=c["id"], description="same time 2", occurred_at="2026-11-01T09:00:00"
    )
    items = api.ok(api.c.get(f"/api/contacts/{c['id']}/activities"))["items"]
    assert [i["id"] for i in items] == [a3["id"], a2["id"], a1["id"]]
    deal_items = api.ok(api.c.get(f"/api/deals/{d['id']}/activities"))["items"]
    assert [i["id"] for i in deal_items] == [a2["id"]]
    assert deal_items[0]["contact_name"] == "Person" and deal_items[0]["deal_name"] == "Deal"


def test_edit_and_delete(api):
    c = api.contact()
    a = api.activity(contact_id=c["id"])
    got = api.ok(
        api.c.patch(f"/api/activities/{a['id']}", json={"description": "Edited", "type": "call"})
    )
    assert got["description"] == "Edited" and got["type"] == "call"
    assert api.c.patch(f"/api/activities/{a['id']}", json={"contact_id": None}).status_code == 422
    api.ok(api.c.delete(f"/api/activities/{a['id']}"), 204)
    assert api.c.get(f"/api/activities/{a['id']}").status_code == 404


def test_stage_change_entry_refuses_patch_and_delete(api):
    d = api.deal()
    api.ok(api.c.patch(f"/api/deals/{d['id']}", json={"stage": "qualified"}))
    entry = api.ok(api.c.get(f"/api/deals/{d['id']}/activities"))["items"][0]
    assert entry["type"] == "stage_change"
    assert (
        api.c.patch(f"/api/activities/{entry['id']}", json={"description": "x"}).status_code == 409
    )
    assert api.c.delete(f"/api/activities/{entry['id']}").status_code == 409


def test_mark_follow_up_done_then_undo(api):
    c = api.contact()
    a = api.activity(contact_id=c["id"], follow_up_date="2026-11-29")
    assert a["follow_up_status"] == "overdue"
    done = api.ok(api.c.patch(f"/api/activities/{a['id']}/done", json={"done": True}))
    assert done["done"] is True and done["follow_up_status"] is None
    undone = api.ok(api.c.patch(f"/api/activities/{a['id']}/done", json={"done": False}))
    assert undone["done"] is False and undone["follow_up_status"] == "overdue"
