from datetime import date, datetime

import pytest

from app import rules

TODAY = date(2026, 11, 30)


# BR-1
@pytest.mark.parametrize(
    "stage,expected",
    [
        ("new", 10),
        ("qualified", 25),
        ("proposal", 50),
        ("negotiation", 75),
        ("won", 100),
        ("lost", 0),
    ],
)
def test_br1_new_deal_takes_stage_default(stage, expected):
    assert rules.initial_probability(stage, None) == expected


def test_br1_given_probability_is_kept():
    assert rules.initial_probability("new", 40) == 40
    assert rules.initial_probability("proposal", 0) == 0


# BR-2
def test_br2_stage_change_resets_probability():
    assert rules.probability_after_update("new", "proposal", 33, None) == 50


def test_br2_stage_change_with_given_probability_keeps_it():
    assert rules.probability_after_update("new", "proposal", 33, 60) == 60


def test_br2_hand_set_probability_without_stage_change_is_kept():
    assert rules.probability_after_update("proposal", "proposal", 33, None) == 33
    assert rules.probability_after_update("proposal", "proposal", 33, 45) == 45


# BR-3
@pytest.mark.parametrize("closed", ["won", "lost"])
def test_br3_closing_sets_close_date_to_today(closed):
    assert (
        rules.close_date_after_stage_change("negotiation", closed, date(2027, 3, 1), TODAY) == TODAY
    )
    assert rules.close_date_after_stage_change("new", closed, None, TODAY) == TODAY


def test_br3_reopening_keeps_close_date():
    d = date(2026, 10, 2)
    assert rules.close_date_after_stage_change("won", "proposal", d, TODAY) == d
    assert rules.close_date_after_stage_change("lost", "new", d, TODAY) == d


def test_br3_no_stage_change_keeps_close_date():
    d = date(2026, 10, 2)
    assert rules.close_date_after_stage_change("won", "won", d, TODAY) == d
    assert rules.close_date_after_stage_change("new", "qualified", d, TODAY) == d


# BR-4
def test_br4_won_makes_main_contact_customer():
    assert rules.contact_to_make_customer("negotiation", "won", 7) == 7


def test_br4_won_without_contact_does_nothing():
    assert rules.contact_to_make_customer("negotiation", "won", None) is None


def test_br4_other_moves_do_nothing():
    assert rules.contact_to_make_customer("new", "lost", 7) is None
    assert rules.contact_to_make_customer("won", "won", 7) is None


# BR-5
def test_br5_stage_change_entry():
    at = datetime(2026, 11, 30, 9, 15)
    e = rules.stage_change_entry(12, "proposal", "negotiation", 4, at)
    assert e["type"] == "stage_change"
    assert e["description"] == "Moved from Proposal to Negotiation"
    assert e["deal_id"] == 12 and e["contact_id"] == 4
    assert e["from_stage"] == "proposal" and e["to_stage"] == "negotiation"
    assert e["occurred_at"] == at
    assert e["follow_up_date"] is None and e["done"] is False


def test_br5_entry_without_main_contact():
    e = rules.stage_change_entry(1, "new", "won", None, datetime(2026, 1, 1))
    assert e["contact_id"] is None
    assert e["description"] == "Moved from New to Won"


# BR-6 — the same fixture cases run in Vitest (frontend/src/lib/totals.test.ts)
TOTALS_FIXTURE = [
    {"stage": "new", "value_cents": 1_000_000, "probability": 10},
    {"stage": "qualified", "value_cents": 333, "probability": 25},  # 83.25 -> 83
    {"stage": "proposal", "value_cents": 101, "probability": 50},  # 50.5 -> 51
    {"stage": "negotiation", "value_cents": 2_500_050, "probability": 75},  # 1875037.5 -> 1875038
    {"stage": "won", "value_cents": 9_999_900, "probability": 100},
    {"stage": "lost", "value_cents": 5_000_000, "probability": 0},
]


@pytest.mark.parametrize(
    "value,prob,expected",
    [
        (1_000_000, 10, 100_000),
        (333, 25, 83),
        (101, 50, 51),
        (2_500_050, 75, 1_875_038),
        (1, 49, 0),
        (1, 50, 1),
        (0, 75, 0),
    ],
)
def test_br6_expected_revenue_rounds_to_cents(value, prob, expected):
    assert rules.expected_revenue_cents(value, prob) == expected


def test_br6_open_totals_leave_out_won_and_lost():
    t = rules.open_totals(TOTALS_FIXTURE)
    assert t.count == 4
    assert t.value_cents == 1_000_000 + 333 + 101 + 2_500_050
    assert t.expected_cents == 100_000 + 83 + 51 + 1_875_038


def test_br6_column_totals_include_everything_given():
    t = rules.sum_deals([d for d in TOTALS_FIXTURE if d["stage"] == "won"])
    assert (t.count, t.value_cents, t.expected_cents) == (1, 9_999_900, 9_999_900)


# BR-7
def test_br7_late_when_open_and_close_date_passed():
    assert rules.is_late("proposal", date(2026, 11, 29), TODAY)


def test_br7_not_late_on_close_date_itself():
    assert not rules.is_late("proposal", TODAY, TODAY)


def test_br7_not_late_without_close_date():
    assert not rules.is_late("new", None, TODAY)


@pytest.mark.parametrize("closed", ["won", "lost"])
def test_br7_not_late_when_closed(closed):
    assert not rules.is_late(closed, date(2026, 1, 1), TODAY)


# BR-8 — the same cases run in Vitest (frontend/src/lib/move.test.ts)
def cols(**kw):
    base = {s: [] for s in ["new", "qualified", "proposal", "negotiation", "won", "lost"]}
    base.update(kw)
    return base


def assert_renumbered(result):
    # positions are list indexes, so each column is 0..n with no gaps and no duplicates
    all_ids = [d for ids in result.values() for d in ids]
    assert len(all_ids) == len(set(all_ids))


@pytest.mark.parametrize(
    "deal,stage,index,expected_new",
    [
        (3, "new", 0, [3, 1, 2, 4]),  # up to the top
        (1, "new", 2, [2, 3, 1, 4]),  # down
        (2, "new", 0, [2, 1, 3, 4]),  # up one
        (1, "new", 3, [2, 3, 4, 1]),  # to the end
        (1, "new", 99, [2, 3, 4, 1]),  # index past the end
        (4, "new", -3, [4, 1, 2, 3]),  # negative index clamps to top
    ],
)
def test_br8_moves_within_a_column(deal, stage, index, expected_new):
    r = rules.move_card(cols(new=[1, 2, 3, 4]), deal, stage, index)
    assert r["new"] == expected_new
    assert_renumbered(r)


def test_br8_move_across_columns():
    r = rules.move_card(cols(new=[1, 2, 3], proposal=[7, 8]), 2, "proposal", 1)
    assert r["new"] == [1, 3]
    assert r["proposal"] == [7, 2, 8]
    assert_renumbered(r)


def test_br8_move_into_empty_column():
    r = rules.move_card(cols(new=[1, 2]), 1, "won", 0)
    assert r["new"] == [2] and r["won"] == [1]


def test_br8_move_across_columns_index_past_end():
    r = rules.move_card(cols(new=[1], lost=[5, 6]), 1, "lost", 10)
    assert r["lost"] == [5, 6, 1] and r["new"] == []


def test_br8_move_from_lost_back_to_open():
    r = rules.move_card(cols(lost=[5, 6], negotiation=[9]), 6, "negotiation", 0)
    assert r["lost"] == [5] and r["negotiation"] == [6, 9]


# BR-12
def test_br12_follow_up_groups_on_boundary_dates():
    assert rules.follow_up_group(date(2026, 11, 29), False, TODAY) == "overdue"
    assert rules.follow_up_group(TODAY, False, TODAY) == "today"
    assert rules.follow_up_group(date(2026, 12, 1), False, TODAY) == "upcoming"


def test_br12_done_and_missing_are_excluded():
    assert rules.follow_up_group(date(2026, 11, 1), True, TODAY) is None
    assert rules.follow_up_group(None, False, TODAY) is None


# BR-13
def test_br13_moving_forward_raises_furthest_stage():
    assert rules.furthest_stage_after("new", "proposal") == "proposal"


def test_br13_moving_back_does_not_lower_it():
    assert rules.furthest_stage_after("negotiation", "qualified") == "negotiation"


def test_br13_lost_does_not_change_it():
    assert rules.furthest_stage_after("proposal", "lost") == "proposal"
    assert rules.furthest_stage_after(None, "lost") == "new"


def test_br13_won_reaches_every_open_stage():
    f = rules.furthest_stage_after("new", "won")
    assert f == "won"
    for s in ["new", "qualified", "proposal", "negotiation"]:
        assert rules.reached(f, s)


def test_br13_funnel_values():
    deals = [
        {"stage": "new", "furthest_stage": "new", "value_cents": 100},
        {"stage": "proposal", "furthest_stage": "proposal", "value_cents": 200},
        {"stage": "lost", "furthest_stage": "qualified", "value_cents": 400},
        {"stage": "won", "furthest_stage": "won", "value_cents": 800},
    ]
    f = {r["stage"]: (r["count"], r["value_cents"]) for r in rules.funnel(deals)}
    assert f["new"] == (4, 1500)
    assert f["qualified"] == (3, 1400)
    assert f["proposal"] == (2, 1000)
    assert f["negotiation"] == (1, 800)
    assert f["won"] == (1, 800)
