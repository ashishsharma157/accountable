def test_grouped_capped_case_insensitive(api):
    for i in range(7):
        api.org(name=f"Harbour {i}")
        api.contact(name=f"Harbour Person {i}")
        api.deal(name=f"Harbour deal {i}")
    api.org(name="Other", industry="harbour shipping")
    r = api.ok(api.c.get("/api/search", params={"q": "HARB"}))
    assert len(r["organizations"]) == 5 and len(r["contacts"]) == 5 and len(r["deals"]) == 5


def test_covers_listed_fields(api):
    api.org(name="Acme", industry="Healthcare")
    api.contact(name="Ann", email="ann@zebra.com")
    r = api.ok(api.c.get("/api/search", params={"q": "health"}))
    assert [o["name"] for o in r["organizations"]] == ["Acme"]
    r = api.ok(api.c.get("/api/search", params={"q": "zebra"}))
    assert [c["name"] for c in r["contacts"]] == ["Ann"]


def test_one_character_returns_nothing(api):
    api.org(name="A")
    r = api.ok(api.c.get("/api/search", params={"q": "a"}))
    assert r["organizations"] == [] and r["contacts"] == [] and r["deals"] == []
