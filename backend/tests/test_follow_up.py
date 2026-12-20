"""A follow-up visit closes the referral (PLAN-CHANGES row 30; plan v2 §8).

Run:  uv run --with pytest --with boto3 pytest backend/tests -q
"""
import json
import os
import sys
from pathlib import Path

import pytest

os.environ.setdefault("AWS_DEFAULT_REGION", "ap-southeast-2")
for name in ("PEOPLE_TABLE", "VISITS_TABLE", "REFERRALS_TABLE"):
    os.environ.setdefault(name, name)
os.environ.setdefault("REFERRAL_FLOW_ARN", "arn:aws:states:::stateMachine:test")
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "functions" / "visits"))

from fakes import FakeDdb, FakeSfn, FakeTable, load  # noqa: E402

visits = load("visits_follow_up_app", "visits")


def referral(status="FOLLOW_UP_DUE", **over):
    return {"referralId": "R-first001", "kind": "CASE", "personId": "P-075", "status": status, "triage": "RED",
            "choAction": "BRING", "createdAt": "2026-12-18T03:00:00+00:00",
            "statusHistory": [{"status": "PENDING_CHO", "at": "2026-12-18T03:00:00+00:00", "actorId": "S-ASHA-01"}], **over}


@pytest.fixture
def world(monkeypatch):
    tables = {
        "PEOPLE_TABLE": FakeTable("personId", [
            {"personId": "P-075", "householdId": "H-12", "village": "V", "ageGroup": "75plus"},
            {"personId": "P-004", "householdId": "H-03", "village": "V", "ageGroup": "1to5y"}]),
        "VISITS_TABLE": FakeTable("visitId"),
        "REFERRALS_TABLE": FakeTable("referralId", [referral()]),
    }
    sfn = FakeSfn()
    monkeypatch.setattr(visits, "_ddb", FakeDdb(tables))
    monkeypatch.setattr(visits, "_sfn", sfn)
    return tables["REFERRALS_TABLE"], sfn


def post(**over):
    b = {"visitId": "V-follow01", "personId": "P-075", "ashaId": "S-ASHA-01", "ts": "2026-12-20T09:00:00+05:30",
         "outcome": "SEEN", "dangerSigns": [], "referralId": "R-first001", "careReceived": True,
         "measurement": {"method": "tap", "breathsPerMin": 18, "quality": "NOT_USED", "refusals": [],
                         "verification": "MANUAL"}}
    b.update(over)
    r = visits.handler({"routeKey": "POST /visits", "body": json.dumps({k: v for k, v in b.items() if v is not None})}, None)
    return r["statusCode"], json.loads(r["body"])


@pytest.mark.parametrize("status", ["FOLLOW_UP_DUE", "ADVISED"])
def test_care_received_closes_the_referral(world, status):
    refs, sfn = world
    refs.rows["R-first001"]["status"] = status
    code, out = post()
    ref = refs.rows["R-first001"]
    assert code == 201 and out["closedReferral"] == {"referralId": "R-first001", "status": "COMPLETED"}
    assert ref["status"] == "COMPLETED" and ref["careReceived"] is True and ref["closedByVisitId"] == "V-follow01"
    assert ref["closedAt"] and "notCompletedReason" not in ref
    assert [h["status"] for h in ref["statusHistory"]] == ["PENDING_CHO", "COMPLETED"]
    assert out["triage"] == "GREEN" and out["referralId"] is None and sfn.started == {}


def test_care_not_received_closes_it_with_the_reason(world):
    refs, _ = world
    _, out = post(careReceived=False, notCompletedReason="fog")
    assert out["closedReferral"]["status"] == "NOT_COMPLETED"
    assert refs.rows["R-first001"]["notCompletedReason"] == "fog"


def test_still_ill_at_the_follow_up_opens_a_new_referral(world):
    refs, sfn = world
    _, out = post(dangerSigns=["confusion"])
    assert out["triage"] == "RED" and out["referralId"] == "R-follow01" and len(sfn.started) == 1
    assert refs.rows["R-first001"]["status"] == "COMPLETED" and refs.rows["R-follow01"]["status"] == "PENDING_CHO"


def test_a_queue_retry_gets_the_same_answer_and_closes_once(world):
    refs, _ = world
    first, again = post()[1], post()
    assert again[0] == 200 and again[1]["closedReferral"] == first["closedReferral"]
    assert len(refs.rows["R-first001"]["statusHistory"]) == 2


@pytest.mark.parametrize("change", [
    {"status": "PENDING_CHO"},      # nobody has answered yet
    {"status": "ESCALATED_SLA"},
    {"status": "NOT_COMPLETED"},    # closed by an earlier visit
    {"personId": "P-004"},          # someone else's referral
])
def test_the_visit_is_still_saved_when_the_referral_cannot_close(world, change):
    refs, _ = world
    refs.rows["R-first001"].update(change)
    before = dict(refs.rows["R-first001"])
    code, out = post()
    assert code == 201 and out["closedReferral"] is None and refs.rows["R-first001"] == before


@pytest.mark.parametrize("over", [
    {"careReceived": None},                                  # which way did it go?
    {"careReceived": "yes"},
    {"careReceived": False},                                 # no reason
    {"careReceived": False, "notCompletedReason": "lazy"},
    {"referralId": "x"},
])
def test_a_bad_follow_up_is_refused(world, over):
    assert post(**over)[0] == 400


def test_an_ordinary_visit_closes_nothing(world):
    refs, _ = world
    code, out = post(referralId=None, careReceived=None)
    assert code == 201 and out["closedReferral"] is None and refs.rows["R-first001"]["status"] == "FOLLOW_UP_DUE"
