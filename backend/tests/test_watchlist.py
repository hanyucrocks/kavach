"""watchlistFn (A): the plan v2 section 7 rules, then the function end to end on the in-memory fakes.

Run:  uv run --with pytest --with boto3 pytest backend/tests -q
"""
import io
import json
import os
import sys
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

import pytest

os.environ.setdefault("AWS_DEFAULT_REGION", "ap-southeast-2")
for env in ("PEOPLE_TABLE", "VISITS_TABLE", "REFERRALS_TABLE", "STAFF_TABLE", "WATCHLISTS_TABLE", "WA_SEND_FN"):
    os.environ.setdefault(env, env)  # the same names the other test files use: they share one process
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "functions" / "watchlist"))

import watchlist as wl  # noqa: E402
from fakes import FakeDdb, FakeLambda, FakeTable, load  # noqa: E402

app = load("watchlist_app", "watchlist")

NOW = datetime(2026, 12, 18, 12, 30, tzinfo=timezone.utc)  # Fri 18 Dec, 18:00 IST


def ago(days: float) -> str:
    return (NOW - timedelta(days=days)).isoformat(timespec="seconds")


def home(**changes) -> dict:
    return {"shelter": "pucca", "warmBedding": True, "heating": "safe", "outdoorExposure": False,
            "caregiver": True, "recordedAt": ago(1), **changes}


def person(pid, hid, age, lat, lon, **extra) -> dict:
    return {"personId": pid, "householdId": hid, "ageGroup": age, "conditions": [], "livesAlone": False,
            "homeRisk": home(), "lat": lat, "lon": lon, "lastVisitAt": ago(2), "village": "V", **extra}


# The plan's own example (v2 section 7, p.11), on a line of homes north of the centre.
PLAN_PEOPLE = [
    person("P-001", "H-07", "lt2m", 26.850, 80.950, firstName="Baby of Sunita", lastVisitAt=ago(4)),
    person("P-002", "H-12", "75plus", 26.852, 80.951, firstName="Ramdeen", conditions=["copd"], livesAlone=True,
           homeRisk=home(shelter="kutcha")),
    person("P-003", "H-15", "75plus", 26.855, 80.952, firstName="Kamla Devi", conditions=["heart_disease"],
           homeRisk=home(heating="unsafe"), lastVisitAt=ago(9)),
    person("P-004", "H-03", "60to74y", 26.858, 80.954, firstName="Ramesh", conditions=["asthma"], lastVisitAt=ago(3)),
]
PLAN_VISITS = {
    "P-001": [{"visitId": "V-mon-001", "personId": "P-001", "outcome": "SEEN", "ts": "2026-12-14T04:00:00+00:00",
               "triage": "RED", "dangerSigns": []}],
    "P-004": [{"visitId": "V-wed-004", "personId": "P-004", "outcome": "UNREACHABLE", "ts": "2026-12-16T04:00:00+00:00",
               "attemptNote": "nobody_home"}],
}
PLAN_REFERRALS = {"P-001": [{"referralId": "R-mon-001", "kind": "CASE", "personId": "P-001", "village": "V",
                             "status": "FOLLOW_UP_DUE", "triage": "RED"}]}
COLD_5C = {"minC": 5.0, "source": "Simulated forecast", "simulated": True}


def plan_list(**kw):
    args = {"forecast": COLD_5C, "budget_min": 180, "now": NOW, **kw}
    return wl.build("V", PLAN_PEOPLE, PLAN_VISITS, PLAN_REFERRALS, **args)


# ---------------------------------------------------------------- the rules

def test_plan_example_scores_order_and_reasons():
    lst = plan_list()
    assert lst["multiplier"] == 1.3 and lst["coldNight"] and lst["forecastMinC"] == 5.0
    items = lst["items"]
    assert [i["personId"] for i in items] == ["P-001", "P-002", "P-003", "P-004"]
    assert [i["tier"] for i in items] == [1, 2, 2, 2]
    assert [i["score"] for i in items] == [None, 15.6, 11.4, 7.5]  # 12 x 1.3, 8 x 1.3 + 1, 5 x 1.3 + 1
    assert items[0]["reasons"] == ["Fast breathing Mon, RED", "Follow-up due"]
    assert items[1]["reasons"] == ["Lives alone", "COPD", "Kutcha house"]
    assert items[2]["reasons"] == ["Heart disease", "Unsafe heating", "Check: not seen 9 days"]
    assert items[3]["reasons"] == ["Asthma", "Check: couldn't reach Wed"]
    assert [i["order"] for i in items] == [1, 2, 3, 4]


def test_four_dimensions_are_kept_apart():
    d = plan_list()["items"][2]["dimensions"]
    assert d["environment"] == {"minC": 5.0, "multiplier": 1.3}
    assert d["vulnerability"]["points"] == 8
    assert {"name": "Age 75+", "points": 4} in d["vulnerability"]["factors"]
    assert d["healthNow"] == {"tier1": False, "triage": None, "reasons": []}
    assert d["uncertainty"] == {"points": 1, "reasons": ["Check: not seen 9 days"]}


def test_multiplier_steps_and_cold_night():
    assert wl.is_cold(10) and not wl.is_cold(10.1) and not wl.is_cold(None)
    assert [wl.multiplier(t) for t in (10, 8, 7, 5, 4, -3)] == [1.0, 1.0, 1.3, 1.3, 1.6, 1.6]
    assert wl.multiplier(12) is None and wl.multiplier(None) is None


def test_warm_night_makes_no_list():
    lst = plan_list(forecast={"minC": 14.0, "source": "Open-Meteo"})
    assert not lst["coldNight"] and lst["forecastAvailable"]
    assert lst["items"] == [] and lst["uncovered"] == []


def test_no_forecast_is_not_a_warm_night():
    lst = plan_list(forecast={"minC": None, "source": None})
    assert not lst["forecastAvailable"] and lst["forecastMinC"] is None and lst["multiplier"] is None
    assert [i["personId"] for i in lst["items"]] == ["P-001"]  # tier 1 only


def test_tier1_stays_in_full_when_time_runs_out():
    lst = plan_list(budget_min=10)  # E2E scenario E: availableMin set low
    assert [i["personId"] for i in lst["items"]] == ["P-001"]
    assert lst["route"]["tier1Overrun"] is True
    assert [u["personId"] for u in lst["uncovered"]] == ["P-002", "P-003", "P-004"]  # by score


def test_zero_minutes_leaves_every_tier2_home_not_covered():
    lst = plan_list(budget_min=0)
    assert [i["tier"] for i in lst["items"]] == [1]
    assert len(lst["uncovered"]) == 3


def test_route_picks_score_per_minute_from_where_she_is():
    far = wl.assess(person("P-FAR", "H-90", "75plus", 26.880, 80.950, conditions=["copd"], livesAlone=True),
                    [], [], NOW, 5.0, 1.3)  # 10 x 1.3 = 13, about 50 min away
    near = wl.assess(person("P-NEAR", "H-91", "60to74y", 26.8505, 80.950), [], [], NOW, 5.0, 1.3)  # 2.6, next door
    route, uncovered, _, _ = wl.plan_route([far, near], (26.850, 80.950), 180)
    assert [c["personId"] for c in route] == ["P-NEAR", "P-FAR"] and uncovered == []  # 2.6/min beats 0.26/min


def test_alone_and_no_caregiver_count_once():
    p = person("P-1", "H-1", "75plus", 26.85, 80.95, livesAlone=True, homeRisk=home(caregiver=False))
    points, factors = wl.vulnerability(p)
    assert points == 4 + 3 and [f["name"] for f in factors] == ["Age 75+", "Lives alone"]


def test_missing_details_add_a_check_never_less():
    bare = {"personId": "P-X", "householdId": "H-X", "village": "V"}
    points, reasons = wl.uncertainty(bare, [], NOW)
    assert reasons == ["Check: never visited", "Check: home details missing", "Check: age group missing",
                       "Check: location missing"]
    assert points == 4


def test_refused_reading_is_a_check():
    v = [{"outcome": "SEEN", "ts": ago(1), "triage": "GREEN", "quality": "REFUSED"}]
    _, reasons = wl.uncertainty(PLAN_PEOPLE[1], v, NOW)
    assert reasons == ["Check: reading refused"]


def test_danger_sign_reason_and_yellow_last_triage():
    p = person("P-9", "H-9", "1to5y", 26.85, 80.95, lastTriage="YELLOW")
    reasons, sev = wl.health_now(p, [], [], NOW)
    assert reasons == ["Last check YELLOW"] and sev == 2
    v = [{"outcome": "SEEN", "ts": ago(1), "triage": "RED", "dangerSigns": ["chest_indrawing"]}]
    reasons, sev = wl.health_now(p, v, [], NOW)
    assert reasons == ["Danger sign Thu, RED"] and sev == 1


def test_slow_breathing_is_named_as_slow():
    visits = {"P-001": [{**PLAN_VISITS["P-001"][0], "triageReasons": ["rule:very_slow_breathing"]}]}
    lst = wl.build("V", PLAN_PEOPLE, visits, PLAN_REFERRALS, forecast=COLD_5C, budget_min=180, now=NOW)
    assert lst["items"][0]["reasons"][0] == "Slow breathing Mon, RED"


def test_old_fast_breathing_alone_is_not_tier1():
    v = [{"outcome": "SEEN", "ts": ago(10), "triage": "YELLOW", "dangerSigns": []}]
    reasons, sev = wl.health_now(person("P-8", "H-8", "1to5y", 26.85, 80.95), v, [], NOW)
    assert reasons == [] and sev is None


def test_statuses_are_worked_out_from_visits():
    stored = plan_list()
    later = (NOW + timedelta(hours=14)).isoformat()  # Sat 08:00 IST
    visits = {
        "P-001": PLAN_VISITS["P-001"] + [
            {"visitId": "V-a1", "outcome": "UNREACHABLE", "ts": later},
            {"visitId": "V-a2", "outcome": "UNREACHABLE", "ts": later.replace("T02:30", "T03:00")}],
        "P-002": [{"visitId": "V-seen", "outcome": "SEEN", "ts": later, "triage": "GREEN"}],
        "P-004": PLAN_VISITS["P-004"],  # before the list: doesn't count
    }
    view = wl.view(stored, visits, NOW + timedelta(hours=15))
    by = {i["personId"]: i for i in view["items"]}
    assert by["P-001"]["status"] == "UNREACHABLE" and by["P-001"]["attempts"] == 2
    assert by["P-001"]["unreachedHighRisk"] is True  # tier 1 after 2 attempts
    assert by["P-002"].items() >= {"status": "VERIFIED", "attempts": 0, "triage": "GREEN", "visitId": "V-seen"}.items()
    assert by["P-004"]["status"] == "UNVERIFIED" and by["P-004"]["attempts"] == 0
    assert by["P-003"]["unreachedHighRisk"] is False  # tier 2 never is


def test_unverified_tier1_is_high_risk_at_noon_next_day():
    stored = plan_list()
    before = wl.view(stored, {}, datetime(2026, 12, 19, 6, 29, tzinfo=timezone.utc))  # 11:59 IST
    after = wl.view(stored, {}, datetime(2026, 12, 19, 6, 30, tzinfo=timezone.utc))  # 12:00 IST
    assert before["items"][0]["unreachedHighRisk"] is False
    assert after["items"][0]["unreachedHighRisk"] is True


def test_unseen_homes_carry_over_with_a_reason():
    yesterday = wl.build("V", PLAN_PEOPLE, {}, PLAN_REFERRALS, COLD_5C, 180, NOW - timedelta(days=1))
    seen = {"P-002": [{"outcome": "SEEN", "ts": ago(0.5), "triage": "GREEN"}]}
    lst = wl.build("V", PLAN_PEOPLE, seen, PLAN_REFERRALS, COLD_5C, 180, NOW, previous=yesterday)
    by = {i["personId"]: i for i in lst["items"]}
    assert "Check: on Thu's list, not seen" in by["P-003"]["reasons"]
    assert not any(r.startswith("Check: on") for r in by["P-002"]["reasons"])  # seen since


def test_forecast_goes_stale_after_a_day():
    stored = plan_list(forecast={**COLD_5C, "fetchedAt": NOW.isoformat()})
    assert wl.view(stored, {}, NOW + timedelta(hours=23))["forecast"]["stale"] is False
    assert wl.view(stored, {}, NOW + timedelta(hours=25))["forecast"]["stale"] is True


def test_whatsapp_line_has_first_names_and_codes_only():
    lst = plan_list()
    names = {p["personId"]: p["firstName"] for p in PLAN_PEOPLE}
    assert wl.homes_line(lst["items"], names) == \
        "1. Baby of Sunita (H-07), 2. Ramdeen (H-12), 3. Kamla Devi (H-15), 4. Ramesh (H-03)"
    many = [{"order": n, "personId": f"P-{n}", "householdId": f"H-{n}"} for n in range(1, 14)]
    assert wl.homes_line(many, {}).endswith("10. P-10 (H-10), +3")


def test_rules_name_their_sources():
    for block in ("coldNight", "multipliers", "vulnerability", "healthNow", "uncertainty", "route", "escalation"):
        assert wl.RULES[block]["source"], block


# ---------------------------------------------------------------- the function, on the fakes

class Table(FakeTable):
    """As DynamoDB does: numbers come back as Decimal."""

    def get_item(self, Key):
        row = self.rows.get(Key[self.key])
        return {"Item": json.loads(json.dumps(row, default=float), parse_float=Decimal)} if row else {}


@pytest.fixture
def world(monkeypatch):
    visits = [dict(v, personId=pid) for pid, vs in PLAN_VISITS.items() for v in vs]
    tables = {
        "PEOPLE_TABLE": Table("personId", PLAN_PEOPLE + [person("P-W1", "H-50", "75plus", 25.0, 80.0, village="W")]),
        "VISITS_TABLE": Table("visitId", visits),
        "REFERRALS_TABLE": Table("referralId", [r for rs in PLAN_REFERRALS.values() for r in rs]),
        "STAFF_TABLE": Table("staffId", [
            {"staffId": "S-ASHA-01", "role": "ASHA", "village": "V", "availableMin": 180, "waPhone": "910000000001"},
            {"staffId": "S-CHO-01", "role": "CHO", "village": "V"}]),
        "WATCHLISTS_TABLE": Table("villageDate"),
    }
    sends = []

    def wa_send(event, context):
        sends.append(event)
        return {"ok": True, "messageId": "wamid.test"}

    monkeypatch.setattr(app, "_ddb", FakeDdb(tables))
    monkeypatch.setattr(app, "_lambda", FakeLambda({os.environ["WA_SEND_FN"]: wa_send}))
    monkeypatch.setattr(app, "_now", lambda: NOW)
    monkeypatch.setattr(app, "APP_URL", "https://app.example/")
    monkeypatch.setattr(app, "DEMO_MODE", True)
    return tables, sends


def get(village="V", **q):
    res = app.handler({"routeKey": "GET /watchlist", "queryStringParameters": {"village": village, **q}}, None)
    return res["statusCode"], json.loads(res["body"])


def test_generate_simulated_then_get_in_the_screens_shape(world):
    _, sends = world
    out = app.handler({"action": "generate", "village": "V", "simulateMinC": 5}, None)
    assert out == {"ok": True, "villageDate": "V#2026-12-18", "coldNight": True, "forecastAvailable": True,
                   "items": 4, "tier1": 1, "uncovered": 0, "sent": True, "send": "sent"}

    status, body = get()
    assert status == 200 and body["ok"] is True
    w = body["watchlist"]
    # The fields B's screen reads (PR #11): top level, then per item.
    assert w["forecastMinC"] == 5 and w["multiplier"] == 1.3 and w["generatedAt"] and w["uncovered"] == []
    assert w["forecast"]["source"] == "Simulated forecast" and w["forecast"]["simulated"] is True
    assert w["forecast"]["place"] == "V centre" and w["forecast"]["fetchedAt"] and w["forecast"]["forDate"] == "2026-12-19"
    first = w["items"][0]
    assert {"personId", "tier", "score", "reasons", "walkMin", "status", "attempts", "dimensions"} <= first.keys()
    assert [i["status"] for i in w["items"]] == ["UNVERIFIED"] * 4 and first["score"] is None
    assert "firstName" not in json.dumps(w) and "lat" not in first  # names come from /people
    assert w["waSentAt"] and w["ashaId"] == "S-ASHA-01"

    assert len(sends) == 1
    msg = sends[0]
    assert msg["action"] == "watchlist" and msg["template"] == "kavach_watchlist" and msg["staffId"] == "S-ASHA-01"
    assert msg["params"] == ["5", "1. Baby of Sunita (H-07), 2. Ramdeen (H-12), 3. Kamla Devi (H-15), 4. Ramesh (H-03)",
                             "https://app.example/"]


def test_get_needs_a_village_and_says_when_there_is_no_list(world):
    assert get(village="")[0] == 400
    assert get(date="18-12-2026")[0] == 400
    status, body = get()
    assert status == 404 and body == {"ok": False, "reason": "no_list"}


def test_get_by_date_and_latest(world, monkeypatch):
    app.handler({"action": "generate", "village": "V", "simulateMinC": 5, "send": False}, None)
    monkeypatch.setattr(app, "_now", lambda: NOW + timedelta(hours=15))  # Sat 09:00 IST: still Friday's list
    assert get()[1]["watchlist"]["date"] == "2026-12-18"
    assert get(date="2026-12-18")[0] == 200
    assert get(date="2026-12-17")[0] == 404


def test_a_couldnt_reach_visit_shows_when_read(world):
    tables, _ = world
    app.handler({"action": "generate", "village": "V", "simulateMinC": 5, "send": False}, None)
    tables["VISITS_TABLE"].put_item(Item={"visitId": "V-now-1", "personId": "P-003", "outcome": "UNREACHABLE",
                                          "ts": (NOW + timedelta(minutes=5)).isoformat(), "attemptNote": "nobody_home"})
    item = next(i for i in get()[1]["watchlist"]["items"] if i["personId"] == "P-003")
    assert item["status"] == "UNREACHABLE" and item["attempts"] == 1


def test_a_rerun_keeps_visits_already_made(world, monkeypatch):
    tables, _ = world
    app.handler({"action": "generate", "village": "V", "simulateMinC": 5, "send": False}, None)
    tables["VISITS_TABLE"].put_item(Item={"visitId": "V-now-2", "personId": "P-002", "outcome": "SEEN",
                                          "ts": (NOW + timedelta(minutes=5)).isoformat(), "triage": "GREEN"})
    monkeypatch.setattr(app, "_now", lambda: NOW + timedelta(minutes=30))
    app.handler({"action": "generate", "village": "V", "simulateMinC": 4, "send": False}, None)
    w = get()[1]["watchlist"]
    assert w["multiplier"] == 1.6
    assert next(i for i in w["items"] if i["personId"] == "P-002")["status"] == "VERIFIED"


def test_available_minutes_override_for_scenario_e(world):
    out = app.handler({"action": "generate", "village": "V", "simulateMinC": 5, "availableMin": 20, "send": False}, None)
    assert out["items"] == 1 and out["uncovered"] == 3


def test_simulation_is_ignored_outside_demo_mode(world, monkeypatch):
    monkeypatch.setattr(app, "DEMO_MODE", False)
    monkeypatch.setattr(app, "fetch_forecast", lambda at, day, place: {"minC": 6.0, "source": "Open-Meteo",
                                                                        "simulated": False, "place": place})
    app.handler({"action": "generate", "village": "V", "simulateMinC": -5, "send": False}, None)
    w = get()[1]["watchlist"]
    assert w["forecast"]["source"] == "Open-Meteo" and w["forecastMinC"] == 6


def test_open_meteo_is_read_for_tomorrow(monkeypatch):
    body = {"daily": {"time": ["2026-12-18", "2026-12-19", "2026-12-20"],
                      "temperature_2m_min": [8.1, 4.4, 6.0], "temperature_2m_max": [21, 19.5, 20],
                      "apparent_temperature_min": [6.0, 2.1, 4.0], "wind_speed_10m_max": [8, 11.2, 9]}}
    seen = {}

    def urlopen(url, timeout):
        seen["url"] = url
        return io.BytesIO(json.dumps(body).encode())

    monkeypatch.setattr(app.urllib.request, "urlopen", urlopen)
    f = app.fetch_forecast((26.851234, 80.95), date(2026, 12, 19), "V centre")
    assert f["minC"] == 4.4 and f["maxC"] == 19.5 and f["apparentMinC"] == 2.1 and f["windMaxKmh"] == 11.2
    assert f["source"] == "Open-Meteo" and f["simulated"] is False and f["forDate"] == "2026-12-19"
    assert "latitude=26.85&" in seen["url"]  # village-level precision only


def test_open_meteo_failure_means_forecast_unavailable(monkeypatch):
    def urlopen(url, timeout):
        raise app.urllib.error.URLError("down")

    monkeypatch.setattr(app.urllib.request, "urlopen", urlopen)
    f = app.fetch_forecast((26.85, 80.95), date(2026, 12, 19), "V centre")
    assert f["minC"] is None and f["source"] is None


def test_a_failed_send_keeps_the_list(world, monkeypatch):
    monkeypatch.setattr(app, "_lambda", FakeLambda({os.environ["WA_SEND_FN"]: lambda e, c: {"ok": False, "reason": "unknown_action"}}))
    out = app.handler({"action": "generate", "village": "V", "simulateMinC": 5}, None)
    assert out["sent"] is False and out["send"] == "failed:unknown_action" and out["items"] == 4
    assert "waSentAt" not in get()[1]["watchlist"]  # the claim is released


def test_no_forecast_list_is_kept_in_the_app_not_sent(world, monkeypatch):
    _, sends = world
    monkeypatch.setattr(app, "fetch_forecast", lambda at, day, place: {"minC": None, "source": None, "place": place})
    out = app.handler({"action": "generate", "village": "V"}, None)
    assert out["forecastAvailable"] is False and out["items"] == 1 and out["send"] == "no_forecast" and sends == []


def test_a_second_run_sends_no_second_message(world):
    _, sends = world  # E2E step 3
    app.handler({"action": "generate", "village": "V", "simulateMinC": 5}, None)
    again = app.handler({"action": "generate", "village": "V", "simulateMinC": 5}, None)
    assert again["sent"] is False and again["send"] == "already_sent" and len(sends) == 1
    assert get()[1]["watchlist"]["waSentAt"]


def test_resend_is_a_demo_switch(world):
    _, sends = world
    app.handler({"action": "generate", "village": "V", "simulateMinC": 5}, None)
    out = app.handler({"action": "generate", "village": "V", "simulateMinC": 5, "resend": True}, None)
    assert out["send"] == "sent" and len(sends) == 2


def test_a_failed_send_is_tried_again_on_the_next_run(world, monkeypatch):
    replies = iter([{"ok": False, "reason": "no_phone"}, {"ok": True}])
    calls = []

    def wa_send(event, context):
        calls.append(event)
        return next(replies)

    monkeypatch.setattr(app, "_lambda", FakeLambda({os.environ["WA_SEND_FN"]: wa_send}))
    first = app.handler({"action": "generate", "village": "V", "simulateMinC": 5}, None)
    second = app.handler({"action": "generate", "village": "V", "simulateMinC": 5}, None)
    assert first["send"] == "failed:no_phone" and second["send"] == "sent" and len(calls) == 2


def test_forecast_unavailable_switch_for_scenario_f(world):
    _, sends = world
    out = app.handler({"action": "generate", "village": "V", "forecastUnavailable": True}, None)
    assert out["forecastAvailable"] is False and out["items"] == 1 and out["send"] == "no_forecast"
    w = get()[1]["watchlist"]
    assert w["forecast"]["source"] is None and w["forecastMinC"] is None and w["items"][0]["tier"] == 1
    assert sends == []


def test_demo_switches_do_nothing_outside_demo_mode(world, monkeypatch):
    monkeypatch.setattr(app, "DEMO_MODE", False)
    monkeypatch.setattr(app, "fetch_forecast", lambda at, day, place: {"minC": 6.0, "source": "Open-Meteo", "place": place})
    out = app.handler({"action": "generate", "village": "V", "forecastUnavailable": True, "send": False}, None)
    assert out["forecastAvailable"] is True and out["items"] == 4


def test_nightly_makes_a_list_for_every_village(world, monkeypatch):
    monkeypatch.setattr(app, "fetch_forecast", lambda at, day, place: {"minC": 6.0, "source": "Open-Meteo", "place": place})
    out = app.handler({}, None)  # the schedule's event
    assert out["ok"] and out["villages"] == 2
    assert {x["villageDate"] for x in out["lists"]} == {"V#2026-12-18", "W#2026-12-18"}


def real_forecast(min_c):
    return lambda at, day, place: {"minC": min_c, "source": "Open-Meteo" if min_c is not None else None,
                                   "simulated": False, "place": place}


def test_nightly_fails_after_making_the_other_lists(world, monkeypatch):
    """One village's error used to be logged and the run still reported ok, so nobody tried again."""
    monkeypatch.setattr(app, "fetch_forecast", real_forecast(6.0))
    real = app.generate

    def generate(village, **kw):
        if village == "V":
            raise RuntimeError("a patient's name must not reach the error")
        return real(village, **kw)

    monkeypatch.setattr(app, "generate", generate)
    with pytest.raises(app.NightlyFailed) as e:
        app.handler({}, None)
    assert str(e.value) == "1 of 2 villages failed: V"
    assert get("W")[0] == 200  # the other village still has its list

    monkeypatch.setattr(app, "generate", real)  # Lambda's retry
    assert [x["sent"] for x in app.handler({}, None)["lists"]] == [True, False]  # W has no ASHA


def test_nightly_fails_when_the_whatsapp_list_is_not_sent(world, monkeypatch):
    _, sends = world
    monkeypatch.setattr(app, "fetch_forecast", real_forecast(6.0))
    good = app._lambda
    monkeypatch.setattr(app, "_lambda", FakeLambda({os.environ["WA_SEND_FN"]: lambda e, c: {"ok": False, "reason": "wa_error"}}))
    with pytest.raises(app.NightlyFailed):
        app.handler({}, None)
    assert get()[0] == 200  # the list is in the app either way

    monkeypatch.setattr(app, "_lambda", good)
    app.handler({}, None)
    app.handler({}, None)
    assert len(sends) == 1  # the retry sends it, once


def test_nightly_demo_shows_a_labelled_simulated_night_when_it_is_warm(world, monkeypatch):
    _, sends = world
    monkeypatch.setattr(app, "fetch_forecast", real_forecast(13.0))
    out = app.handler({}, None)  # the schedule's event
    v = next(x for x in out["lists"] if x["villageDate"] == "V#2026-12-18")
    assert v["items"] == 4 and v["sent"] is False and v["send"] == "warm_night"
    w = get()[1]["watchlist"]
    assert w["forecast"]["source"] == "Simulated forecast" and w["forecast"]["simulated"] is True
    assert w["forecastMinC"] == 5 and w["coldNight"] is True and len(w["items"]) == 4
    assert sends == [] and "waSentAt" not in w  # nobody is told on WhatsApp that a warm night is cold


def test_nightly_warm_night_outside_demo_mode_makes_no_list(world, monkeypatch):
    _, sends = world
    monkeypatch.setattr(app, "DEMO_MODE", False)
    monkeypatch.setattr(app, "fetch_forecast", real_forecast(13.0))
    app.handler({}, None)
    w = get()[1]["watchlist"]
    assert w["items"] == [] and w["coldNight"] is False and w["forecastMinC"] == 13 and sends == []
    assert w["forecast"]["source"] == "Open-Meteo" and w["forecast"]["simulated"] is False


@pytest.mark.parametrize("min_c, simulated", [(10.0, False), (10.1, True)])
def test_nightly_demo_keeps_the_real_forecast_on_a_cold_night(world, monkeypatch, min_c, simulated):
    _, sends = world
    monkeypatch.setattr(app, "fetch_forecast", real_forecast(min_c))
    app.handler({}, None)
    w = get()[1]["watchlist"]
    assert w["forecast"]["simulated"] is simulated and w["forecastMinC"] == (5 if simulated else min_c)
    assert bool(sends) is not simulated


def test_nightly_demo_never_simulates_a_missing_forecast(world, monkeypatch):
    _, sends = world
    monkeypatch.setattr(app, "fetch_forecast", real_forecast(None))
    app.handler({}, None)
    w = get()[1]["watchlist"]
    assert w["forecastAvailable"] is False and w["forecastMinC"] is None and sends == []
    assert [i["tier"] for i in w["items"]] == [1]


def test_generate_by_hand_on_a_warm_night_stays_warm(world, monkeypatch):
    monkeypatch.setattr(app, "fetch_forecast", real_forecast(13.0))
    out = app.handler({"action": "generate", "village": "V"}, None)
    assert out["items"] == 0 and out["coldNight"] is False


def test_logs_carry_no_names_or_phones(world, capsys):
    app.handler({"action": "generate", "village": "V", "simulateMinC": 5}, None)
    get()
    logs = capsys.readouterr().out
    for p in PLAN_PEOPLE:
        assert p["firstName"] not in logs
    assert "910000000001" not in logs and "H-07" not in logs


def test_unknown_route_and_action(world):
    assert app.handler({"routeKey": "POST /watchlist"}, None)["statusCode"] == 404
    assert app.handler({"action": "nope"}, None) == {"ok": False, "reason": "unknown_action"}
    assert app.handler({"action": "generate"}, None)["reason"] == "bad_request"
    assert app.handler({"action": "generate", "village": "NOPE"}, None)["reason"] == "unknown_village"
