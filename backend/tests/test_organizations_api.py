import pytest


def test_create_with_only_name(api):
    o = api.org(name="Acme")
    assert o["name"] == "Acme" and o["website"] is None and o["contact_count"] == 0


def test_website_gets_https(api):
    assert api.org(website="acme.com")["website"] == "https://acme.com"


@pytest.mark.parametrize(
    "body",
    [{"name": ""}, {"name": "   "}, {"name": "x" * 201}, {"name": "A", "website": "not a url"}],
)
def test_validation_errors(api, body):
    assert api.c.post("/api/organizations", json=body).status_code == 422


def test_missing_is_404(api):
    assert api.c.get("/api/organizations/999").status_code == 404
    assert api.c.patch("/api/organizations/999", json={"name": "x"}).status_code == 404
    assert api.c.delete("/api/organizations/999").status_code == 404


def test_edit(api):
    o = api.org(name="Acme")
    o2 = api.ok(
        api.c.patch(f"/api/organizations/{o['id']}", json={"industry": "retail", "notes": "n"})
    )
    assert o2["industry"] == "retail" and o2["name"] == "Acme"
    assert api.c.patch(f"/api/organizations/{o['id']}", json={"name": ""}).status_code == 422


def test_search_covers_name_industry_website(api):
    api.org(name="Alpha Works", industry="retail", website="alpha.com")
    api.org(name="Beta", industry="Healthcare", website="zed.io")
    api.org(name="Gamma", industry="finance", website="gamma-beta.net")
    names = lambda q: sorted(
        i["name"] for i in api.ok(api.c.get("/api/organizations", params={"q": q}))["items"]
    )
    assert names("alpha") == ["Alpha Works"]
    assert names("HEALTH") == ["Beta"]
    assert names("zed.io") == ["Beta"]
    assert names("beta") == ["Beta", "Gamma"]
    assert names("100%") == []


def test_sorts_both_ways_and_unknown_sort_refused(api):
    a = api.org(name="A", industry="z")
    b = api.org(name="B", industry="y", website="b.com")
    api.contact(organization_id=b["id"])
    api.deal(organization_id=a["id"], value_cents=500)
    api.deal(organization_id=a["id"], value_cents=500)
    api.deal(organization_id=b["id"], value_cents=9000, stage="won")  # not open
    for key in ["name", "industry", "website", "contact_count", "open_deal_count", "open_value"]:
        asc = [
            i["name"]
            for i in api.ok(api.c.get("/api/organizations", params={"sort": key}))["items"]
        ]
        desc = [
            i["name"]
            for i in api.ok(api.c.get("/api/organizations", params={"sort": key, "dir": "desc"}))[
                "items"
            ]
        ]
        assert sorted(asc) == ["A", "B"] and sorted(desc) == ["A", "B"]
        if key != "website":  # nulls last in both directions
            assert asc == list(reversed(desc)), key
    items = {i["name"]: i for i in api.ok(api.c.get("/api/organizations"))["items"]}
    assert items["A"]["open_deal_count"] == 2 and items["A"]["open_value_cents"] == 1000
    assert items["B"]["open_deal_count"] == 0 and items["B"]["contact_count"] == 1
    assert api.c.get("/api/organizations", params={"sort": "drop table"}).status_code == 422
    assert api.c.get("/api/organizations", params={"dir": "sideways"}).status_code == 422


def test_paging(api):
    for i in range(30):
        api.org(name=f"Org {i:02d}")
    p1 = api.ok(api.c.get("/api/organizations", params={"page_size": 25}))
    p2 = api.ok(api.c.get("/api/organizations", params={"page_size": 25, "page": 2}))
    assert p1["total"] == 30 and len(p1["items"]) == 25 and len(p2["items"]) == 5
    assert p2["items"][0]["name"] == "Org 25"


def test_delete_impact_then_delete_keeps_contacts_and_deals(api):
    o = api.org(name="Brightline")
    c = api.contact(organization_id=o["id"])
    d = api.deal(organization_id=o["id"])
    imp = api.ok(api.c.get(f"/api/organizations/{o['id']}/delete-impact"))
    assert imp == {"name": "Brightline", "contacts": 1, "deals": 1}
    api.ok(api.c.delete(f"/api/organizations/{o['id']}"), 204)
    assert api.ok(api.c.get(f"/api/contacts/{c['id']}"))["organization_id"] is None
    assert api.ok(api.c.get(f"/api/deals/{d['id']}"))["organization_id"] is None
