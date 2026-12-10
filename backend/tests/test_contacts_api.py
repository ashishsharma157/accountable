import pytest


def test_create_with_only_name_defaults_to_lead(api):
    c = api.contact(name="Ann")
    assert c["status"] == "lead" and c["organization_name"] is None


@pytest.mark.parametrize(
    "body",
    [
        {"name": ""},
        {"name": "A", "email": "nope"},
        {"name": "A", "status": "vip"},
        {"name": "A", "organization_id": 999},
    ],
)
def test_validation(api, body):
    assert api.c.post("/api/contacts", json=body).status_code == 422


def test_get_includes_organization_name_and_404(api):
    o = api.org(name="Acme")
    c = api.contact(organization_id=o["id"])
    assert api.ok(api.c.get(f"/api/contacts/{c['id']}"))["organization_name"] == "Acme"
    assert api.c.get("/api/contacts/999").status_code == 404


def test_search_covers_listed_columns(api):
    o = api.org(name="Northgate")
    api.contact(name="Ann Lee", email="ann@x.com", phone="555-0101", job_title="Buyer")
    api.contact(name="Bob Ray", organization_id=o["id"])
    names = lambda q: [
        i["name"] for i in api.ok(api.c.get("/api/contacts", params={"q": q}))["items"]
    ]
    assert names("ann l") == ["Ann Lee"]
    assert names("ANN@X") == ["Ann Lee"]
    assert names("0101") == ["Ann Lee"]
    assert names("buyer") == ["Ann Lee"]
    assert names("northgate") == ["Bob Ray"]


def test_sorts_and_status_filter_and_counts(api):
    o = api.org(name="Zeta")
    api.contact(name="Cara", status="customer", email="c@x.com", phone="3", job_title="c")
    api.contact(
        name="Abe",
        status="lead",
        organization_id=o["id"],
        email="a@x.com",
        phone="1",
        job_title="a",
    )
    api.contact(name="Bea", status="qualified", email="b@x.com", phone="2", job_title="b")
    for key in ["name", "organization", "job_title", "email", "phone", "status"]:
        asc = [i["name"] for i in api.ok(api.c.get("/api/contacts", params={"sort": key}))["items"]]
        desc = [
            i["name"]
            for i in api.ok(api.c.get("/api/contacts", params={"sort": key, "dir": "desc"}))[
                "items"
            ]
        ]
        if key != "organization":
            assert asc == list(reversed(desc)), key
    assert [
        i["name"] for i in api.ok(api.c.get("/api/contacts", params={"sort": "status"}))["items"]
    ] == ["Abe", "Bea", "Cara"]
    assert api.c.get("/api/contacts", params={"sort": "bogus"}).status_code == 422
    leads = api.ok(api.c.get("/api/contacts", params={"status": "lead"}))
    assert [i["name"] for i in leads["items"]] == ["Abe"] and leads["total"] == 1
    assert api.ok(api.c.get("/api/contacts/status-counts")) == {
        "lead": 1,
        "qualified": 1,
        "customer": 1,
        "all": 3,
    }
    assert api.ok(api.c.get("/api/contacts/status-counts", params={"q": "zeta"}))["all"] == 1
    assert api.ok(api.c.get("/api/contacts", params={"organization_id": o["id"]}))["total"] == 1


def test_delete_impact_and_effects(api):
    c = api.contact(name="Ann")
    d = api.deal(main_contact_id=c["id"])
    a = api.activity(contact_id=c["id"], deal_id=d["id"])
    imp = api.ok(api.c.get(f"/api/contacts/{c['id']}/delete-impact"))
    assert imp == {"name": "Ann", "deals": 1, "activities": 1}
    api.ok(api.c.delete(f"/api/contacts/{c['id']}"), 204)
    assert api.ok(api.c.get(f"/api/deals/{d['id']}"))["main_contact_id"] is None
    act = api.ok(api.c.get(f"/api/activities/{a['id']}"))
    assert act["contact_id"] is None and act["deal_id"] == d["id"]
