"""POST /visits end to end on the in-memory fakes: referrals, the hand-count backstop, UTC times.

Run:  uv run --with pytest --with boto3 pytest backend/tests -q
"""
import json
import os
import sys
from pathlib import Path

import pytest

os.environ.setdefault("AWS_DEFAULT_REGION", "ap-southeast-2")
for env in ("PEOPLE_TABLE", "VISITS_TABLE", "REFERRALS_TABLE"):
    os.environ.setdefault(env, env)
os.environ.setdefault("REFERRAL_FLOW_ARN", "arn:aws:states:::stateMachine:test")
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "functions" / "visits"))

from fakes import FakeDdb, FakeSfn, FakeTable, load  # noqa: E402

visits = load("visits_post_app", "visits")

CAMERA = {"method": "camera", "breathsPerMin": 64, "confidence": 0.8, "consentAt": "2026-12-18T09:00:00+05:30",
          "quality": "PASS", "refusals": [], "verification": "UNVERIFIED", "algoVersion": "camera-v1"}


@pytest.fixture
def world(monkeypatch):
    tables = {
        "PEOPLE_TABLE": FakeTable("personId", [
            {"personId": "P-001", "householdId": "H-07", "village": "V", "ageGroup": "lt2m",
             "lastVisitAt": "2026-12-18T02:00:00+00:00"},
            {"personId": "P-004", "householdId": "H-03", "village": "V", "ageGroup": "1to5y"},
            {"personId": "P-075", "householdId": "H-12", "village": "V", "ageGroup": "75plus"},
            {"personId": "P-BAD", "householdId": "H-99", "village": "V", "ageGroup": "adult"}]),
        "VISITS_TABLE": FakeTable("visitId"),
        "REFERRALS_TABLE": FakeTable("referralId"),
    }
    sfn = FakeSfn()
    monkeypatch.setattr(visits, "_ddb", FakeDdb(tables))
    monkeypatch.setattr(visits, "_sfn", sfn)
    return tables, sfn


def post(**over):
    b = {"visitId": "V-test0001", "personId": "P-004", "ashaId": "S-ASHA-01",
         "ts": "2026-12-18T09:01:00+05:30", "outcome": "SEEN", "dangerSigns": [], "measurement": None}
    b.update(over)
    r = visits.handler({"routeKey": "POST /visits", "body": json.dumps(b)}, None)
    return r["statusCode"], json.loads(r["body"])


def test_sign_from_another_band_is_saved_and_referred(world):
    tables, sfn = world
    code, out = post(dangerSigns=["shivering"])  # an elder sign ticked for a child
    assert code == 201 and out["triage"] == "RED" and out["referralId"]
    assert out["visitId"] in sfn.started


@pytest.mark.parametrize("person,triage", [("P-004", "YELLOW"), ("P-001", "RED")])  # 1-5 y fast; infant fast
def test_unconfirmed_camera_count_alone_is_saved_but_starts_no_referral(world, person, triage):
    tables, sfn = world
    code, out = post(personId=person, measurement=CAMERA)  # 64/min, nothing else
    assert code == 201 and out["triage"] == triage
    assert out["handCountNeeded"] is True and out["referralId"] is None and sfn.started == {}
    assert tables["VISITS_TABLE"].rows["V-test0001"]["referralHeld"] == "hand_count_needed"


@pytest.mark.parametrize("over", [
    {"measurement": {**CAMERA, "manualBpm": 62, "verification": "CONFIRMED"}},   # hand-checked
    {"measurement": {**CAMERA, "manualBpm": 40, "verification": "DISAGREED"}},   # hand count taken
    {"measurement": CAMERA, "dangerSigns": ["chest_indrawing"]},                 # a sign as well
    {"measurement": {**CAMERA, "method": "tap", "verification": "MANUAL", "consentAt": None}},
])
def test_other_evidence_starts_the_referral(world, over):
    tables, sfn = world
    code, out = post(**over)
    assert code == 201 and out["handCountNeeded"] is False and out["referralId"]
    assert len(sfn.started) == 1


def test_a_slow_hand_count_is_not_hidden_by_a_higher_camera_count(world):
    tables, sfn = world
    code, out = post(personId="P-075", measurement={**CAMERA, "breathsPerMin": 16, "manualBpm": 8, "verification": "DISAGREED"})
    assert code == 201 and (out["triage"], out["countForTriage"]) == ("RED", 8)
    assert out["reasons"] == ["rule:very_slow_breathing"] and out["referralId"] and len(sfn.started) == 1


def test_unknown_age_group_is_retryable_not_refused(world):
    # Server data is wrong: 500 so the phone keeps the visit and retries once it's fixed.
    code, out = post(personId="P-BAD", dangerSigns=["chest_indrawing"])
    assert code == 500 and out["reason"] == "bad_person_data"


def test_late_synced_older_visit_does_not_overwrite_last_visit(world):
    tables, _ = world
    # 07:00 IST = 01:30 UTC, earlier than the stored 02:00 UTC: must not win.
    post(personId="P-001", ts="2026-12-18T07:00:00+05:30")
    assert tables["PEOPLE_TABLE"].rows["P-001"]["lastVisitAt"] == "2026-12-18T02:00:00+00:00"
    post(visitId="V-test0002", personId="P-001", ts="2026-12-18T08:00:00+05:30")  # 02:30 UTC: newer
    assert tables["PEOPLE_TABLE"].rows["P-001"]["lastVisitAt"] == "2026-12-18T02:30:00+00:00"


def test_people_returns_only_what_the_app_shows(world):
    """The API has no login, so anyone can read this: no health conditions, no home location, and
    not who lives alone. The watch list reads those on the server."""
    tables, _ = world
    tables["PEOPLE_TABLE"].rows["P-004"].update(
        firstName="Ramesh", villageName="Rampur", conditions=["asthma"], livesAlone=True,
        homeRisk={"house": "kutcha"}, lat=28.8, lon=79.0, lastTriage="RED")
    r = visits.handler({"routeKey": "GET /people", "queryStringParameters": {"village": "V"}}, None)
    people = {p["personId"]: p for p in json.loads(r["body"])["people"]}
    assert r["statusCode"] == 200 and "P-001" in people
    assert people["P-004"] == {"personId": "P-004", "householdId": "H-03", "village": "V", "villageName": "Rampur",
                               "firstName": "Ramesh", "ageGroup": "1to5y"}
