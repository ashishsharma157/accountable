from app.stages import STAGES


def names(board, stage):
    col = next(c for c in board["columns"] if c["stage"] == stage)
    return [d["name"] for d in col["deals"]]


def test_board_has_six_columns_with_totals_and_board_leaves_out_closed(api):
    api.deal(name="N", stage="new", value_cents=1000)  # expected 100
    api.deal(name="P", stage="proposal", value_cents=333)  # expected 167 (166.5 rounds up)
    api.deal(name="W", stage="won", value_cents=50_000)
    api.deal(name="L", stage="lost", value_cents=70_000)
    b = api.ok(api.c.get("/api/pipeline"))
    assert [c["stage"] for c in b["columns"]] == STAGES
    cols = {c["stage"]: c for c in b["columns"]}
    assert (
        cols["proposal"]["count"],
        cols["proposal"]["value_cents"],
        cols["proposal"]["expected_cents"],
    ) == (1, 333, 167)
    assert cols["won"]["value_cents"] == 50_000 and cols["won"]["expected_cents"] == 50_000
    assert b["board"] == {"count": 2, "value_cents": 1333, "expected_cents": 267}
    assert b["filtered"] is False


def test_move_within_column_and_across(api):
    for n in "DCBA":
        api.deal(name=n)  # each goes to the top: A B C D
    b = api.ok(api.c.get("/api/pipeline"))
    assert names(b, "new") == ["A", "B", "C", "D"]
    ids = {d["name"]: d["id"] for d in b["columns"][0]["deals"]}
    api.ok(api.c.post(f"/api/deals/{ids['A']}/move", json={"stage": "new", "index": 2}))
    assert names(api.ok(api.c.get("/api/pipeline")), "new") == ["B", "C", "A", "D"]
    api.ok(api.c.post(f"/api/deals/{ids['D']}/move", json={"stage": "new", "index": 0}))
    assert names(api.ok(api.c.get("/api/pipeline")), "new") == ["D", "B", "C", "A"]
    res = api.ok(api.c.post(f"/api/deals/{ids['C']}/move", json={"stage": "proposal", "index": 5}))
    assert res["deal"]["stage"] == "proposal" and res["deal"]["probability"] == 50
    assert set(res["columns"]) == {"new", "proposal"}
    assert res["columns"]["new"]["count"] == 3 and res["columns"]["proposal"]["count"] == 1
    assert res["board"]["count"] == 4
    b = api.ok(api.c.get("/api/pipeline"))
    assert names(b, "new") == ["D", "B", "A"] and names(b, "proposal") == ["C"]
    positions = [d["position"] for d in b["columns"][0]["deals"]]
    assert positions == [0, 1, 2]


def test_move_to_won_closes_and_returns_new_totals(api):
    c = api.contact(name="Ann")
    d = api.deal(name="Big", stage="negotiation", value_cents=10_000, main_contact_id=c["id"])
    res = api.ok(api.c.post(f"/api/deals/{d['id']}/move", json={"stage": "won", "index": 0}))
    assert res["deal"]["close_date"] == "2026-11-30"
    assert res["board"] == {"count": 0, "value_cents": 0, "expected_cents": 0}
    assert res["columns"]["won"]["value_cents"] == 10_000
    assert api.ok(api.c.get(f"/api/contacts/{c['id']}"))["status"] == "customer"
    tl = api.ok(api.c.get(f"/api/deals/{d['id']}/activities"))["items"]
    assert tl[0]["description"] == "Moved from Negotiation to Won"


def test_move_within_column_creates_no_history(api):
    a = api.deal(name="A")
    api.deal(name="B")
    api.ok(api.c.post(f"/api/deals/{a['id']}/move", json={"stage": "new", "index": 0}))
    assert api.ok(api.c.get(f"/api/deals/{a['id']}/activities"))["total"] == 0


def test_bad_move_is_422(api):
    d = api.deal()
    assert (
        api.c.post(f"/api/deals/{d['id']}/move", json={"stage": "nowhere", "index": 0}).status_code
        == 422
    )
    assert (
        api.c.post(f"/api/deals/{d['id']}/move", json={"stage": "new", "index": -1}).status_code
        == 422
    )


def test_column_paging(api):
    for i in range(60):
        api.deal(name=f"D{59 - i:02d}")  # ends up D00 at the top
    b = api.ok(api.c.get("/api/pipeline"))
    first = b["columns"][0]
    assert first["count"] == 60 and len(first["deals"]) == 50
    more = api.ok(api.c.get("/api/pipeline/new", params={"offset": 50, "limit": 30}))
    assert [d["name"] for d in more["deals"]] == [f"D{i:02d}" for i in range(50, 60)]
    assert api.c.get("/api/pipeline/bogus").status_code == 404


def test_q_and_filters_narrow_board_and_totals(api):
    api.deal(name="Acme renewal", value_cents=100, close_date="2026-11-20")  # late
    api.deal(name="Other", value_cents=900, close_date="2026-12-15")
    api.deal(name="Month", value_cents=50, close_date="2026-11-30", stage="proposal")
    b = api.ok(api.c.get("/api/pipeline", params={"q": "acme"}))
    assert (
        names(b, "new") == ["Acme renewal"] and b["board"]["value_cents"] == 100 and b["filtered"]
    )
    late = api.ok(api.c.get("/api/pipeline", params={"filter": "late"}))
    assert late["board"]["count"] == 1 and late["late_count"] == 1
    month = api.ok(api.c.get("/api/pipeline", params={"filter": "month"}))
    assert sorted(d["name"] for c in month["columns"] for d in c["deals"]) == [
        "Acme renewal",
        "Month",
    ]
