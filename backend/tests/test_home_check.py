"""The winter-readiness check and "support needed" (PLAN-CHANGES row 29; plan v2 §4 step 7, §11).

Run:  uv run --with pytest --with boto3 pytest backend/tests -q
"""
import json
import os
import sys
from pathlib import Path

import pytest

os.environ.setdefault("AWS_DEFAULT_REGION", "ap-southeast-2")
for name in ("PEOPLE_TABLE", "VISITS_TABLE", "REFERRALS_TABLE", "STAFF_TABLE"):
    os.environ.setdefault(name, name)
os.environ.setdefault("REFERRAL_FLOW_ARN", "arn:aws:states:::stateMachine:test")
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "functions" / "visits"))

from fakes import FakeDdb, FakeSfn, FakeTable, load  # noqa: E402

visits = load("visits_home_app", "visits")
referrals = load("referrals_home_app", "referrals")

OLD = {"shelter": "kutcha", "warmBedding": False, "heating": "none", "outdoorExposure": False, "caregiver": True,
       "recordedAt": "2026-12-17T02:30:00+00:00"}
GREEN = {"method": "tap", "breathsPerMin": 18, "quality": "NOT_USED", "refusals": [], "verification": "MANUAL"}


@pytest.fixture
def world(monkeypatch):
    tables = {
        "PEOPLE_TABLE": FakeTable("personId", [
            {"personId": "P-028", "householdId": "H-23", "village": "V", "villageName": "Rampur", "firstName": "Kaushalya",
             "ageGroup": "75plus", "homeRisk": dict(OLD)},
            {"personId": "P-029", "householdId": "H-23", "village": "V", "villageName": "Rampur", "firstName": "Golu",
             "ageGroup": "1to5y", "homeRisk": dict(OLD)},
            {"personId": "P-900", "householdId": "H-23", "village": "W", "firstName": "Other", "ageGroup": "75plus",
             "homeRisk": dict(OLD)},
            {"personId": "P-075", "householdId": "H-12", "village": "V", "villageName": "Rampur", "firstName": "Ramdeen",
             "ageGroup": "75plus"}]),
        "VISITS_TABLE": FakeTable("visitId"),
        "REFERRALS_TABLE": FakeTable("referralId"),
    }
    ddb = FakeDdb(tables)
    monkeypatch.setattr(visits, "_ddb", ddb)
    monkeypatch.setattr(visits, "_sfn", FakeSfn())
    monkeypatch.setattr(referrals, "_ddb", ddb)
    return tables["PEOPLE_TABLE"].rows, tables["VISITS_TABLE"].rows


def post(**over):
    b = {"visitId": "V-home0001", "personId": "P-028", "ashaId": "S-ASHA-01", "ts": "2026-12-20T14:00:00+05:30",
         "outcome": "SEEN", "dangerSigns": [], "measurement": GREEN}
    b.update(over)
    r = visits.handler({"routeKey": "POST /visits", "body": json.dumps(b)}, None)
    return r["statusCode"], json.loads(r["body"])


def summary(**query):
    r = referrals.handler({"routeKey": "GET /summary", "queryStringParameters": query or None}, None)
    return r["statusCode"], json.loads(r["body"])


def test_the_home_check_updates_everyone_in_the_home_and_keeps_what_was_not_asked(world):
    people, saved = world
    code, _ = post(readiness={"warmBedding": True, "heating": "unsafe"})
    assert code == 201 and saved["V-home0001"]["readiness"] == {"warmBedding": True, "heating": "unsafe"}
    for pid in ("P-028", "P-029"):
        assert people[pid]["homeRisk"] == {**OLD, "warmBedding": True, "heating": "unsafe",
                                           "recordedAt": "2026-12-20T08:30:00+00:00"}
    assert people["P-900"]["homeRisk"] == OLD  # the same code in another village is another home


def test_a_home_never_checked_before_gets_its_first_details(world):
    people, _ = world
    post(personId="P-075", readiness={"caregiver": False})
    assert people["P-075"]["homeRisk"] == {"caregiver": False, "recordedAt": "2026-12-20T08:30:00+00:00"}


def test_an_older_visit_sent_late_does_not_undo_a_newer_check(world):
    people, _ = world
    post(readiness={"heating": "safe"})
    post(visitId="V-home0002", ts="2026-12-20T09:00:00+05:30", readiness={"heating": "unsafe"})
    assert people["P-028"]["homeRisk"]["heating"] == "safe"


def test_support_needed_is_requested_once_per_home(world):
    people, saved = world
    ask = [{"kind": "blanket"}, {"kind": "safe_heating"}, {"kind": "blanket"}]
    assert post(supportNeeded=ask)[0] == 201
    assert saved["V-home0001"]["supportNeeded"] == ["blanket", "safe_heating"]
    want = [{"kind": k, "status": "REQUESTED", "at": "2026-12-20T08:30:00+00:00"} for k in ("blanket", "safe_heating")]
    assert people["P-028"]["supportNeeded"] == want
    assert post(supportNeeded=ask)[0] == 200  # the phone's queue sends it again
    post(visitId="V-home0003", personId="P-029", supportNeeded=[{"kind": "blanket"}, {"kind": "warm_clothes"}])
    assert people["P-028"]["supportNeeded"] == want  # another person in the same home: only the new need is added
    assert [s["kind"] for s in people["P-029"]["supportNeeded"]] == ["warm_clothes"]


def test_an_ordinary_visit_leaves_the_home_alone(world):
    people, saved = world
    before = json.dumps(people["P-028"]["homeRisk"])
    assert post()[0] == 201
    assert json.dumps(people["P-028"]["homeRisk"]) == before and "supportNeeded" not in people["P-028"]
    assert "readiness" not in saved["V-home0001"] and "supportNeeded" not in saved["V-home0001"]


@pytest.mark.parametrize("over", [
    {"readiness": ["kutcha"]},
    {"readiness": {"heating": "fire"}},
    {"readiness": {"shelter": True}},
    {"readiness": {"warmBedding": "yes"}},
    {"readiness": {"income": 5}},
    {"supportNeeded": "blanket"},
    {"supportNeeded": ["blanket"]},
    {"supportNeeded": [{"kind": "money"}]},
])
def test_a_bad_home_check_is_refused_and_saves_nothing(world, over):
    people, saved = world
    assert post(**over)[0] == 400
    assert saved == {} and people["P-028"]["homeRisk"] == OLD


def test_the_triage_does_not_depend_on_the_home(world):
    assert post(readiness={"heating": "unsafe", "warmBedding": False}, supportNeeded=[{"kind": "blanket"}])[1]["triage"] == "GREEN"


def test_summary_counts_homes_and_names_nobody(world):
    assert summary(block="DEMO-BLOCK")[1]["supportNeeded"] == {"homes": 0, "byKind": {}, "requests": []}
    post(supportNeeded=[{"kind": "blanket"}])
    post(visitId="V-home0003", personId="P-029", ts="2026-12-20T14:05:00+05:30", supportNeeded=[{"kind": "warm_clothes"}])
    post(visitId="V-home0004", personId="P-075", ts="2026-12-20T14:10:00+05:30", supportNeeded=[{"kind": "blanket"}])
    code, out = summary(block="DEMO-BLOCK")
    assert code == 200 and out["ok"] is True and out["block"] == "DEMO-BLOCK"
    assert out["supportNeeded"] == {
        "homes": 2, "byKind": {"blanket": 2, "warm_clothes": 1},
        "requests": [
            {"householdId": "H-12", "village": "V", "villageName": "Rampur", "kinds": ["blanket"], "at": "2026-12-20T08:40:00+00:00"},
            {"householdId": "H-23", "village": "V", "villageName": "Rampur", "kinds": ["blanket", "warm_clothes"],
             "at": "2026-12-20T08:35:00+00:00"}]}
    assert not any(n in json.dumps(out) for n in ("Kaushalya", "Golu", "Ramdeen", "P-0"))


def test_summary_needs_a_block(world):
    assert summary()[0] == 400


def test_logs_say_nothing_about_the_home(world, capsys):
    post(readiness={"heating": "unsafe"}, supportNeeded=[{"kind": "blanket"}])
    summary(block="DEMO-BLOCK")
    logs = capsys.readouterr().out
    assert not any(w in logs for w in ("unsafe", "blanket", "H-23", "Kaushalya"))
