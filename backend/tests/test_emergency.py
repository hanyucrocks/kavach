"""emergencyFn and its waSendFn actions on the in-memory fakes. No AWS or network calls.

Run:  uv run --with pytest --with boto3 pytest backend/tests -q
"""
import json
import os
from pathlib import Path

import pytest

os.environ.setdefault("AWS_DEFAULT_REGION", "ap-southeast-2")
for env in ("PEOPLE_TABLE", "STAFF_TABLE", "REFERRALS_TABLE", "WA_SEND_FN"):
    os.environ.setdefault(env, env)
os.environ.setdefault("EMERGENCY_FLOW_ARN", "arn:aws:states:::stateMachine:emergency")

from fakes import FakeDdb, FakeLambda, FakeSfn, FakeSsm, FakeTable, load  # noqa: E402

emergency = load("emergency_app", "emergency")
wa_send = load("wa_send_em_app", "wa_send")

CHO, BLOCK, ASHA = "919800000001", "919800000002", "919800000003"
ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture
def world(monkeypatch):
    tables = {
        "PEOPLE_TABLE": FakeTable("personId", [
            {"personId": "P-002", "householdId": "H-12", "firstName": "Ramdeen", "ageGroup": "75plus",
             "village": "V", "lat": 26.851, "lon": 80.951}]),
        "STAFF_TABLE": FakeTable("staffId", [
            {"staffId": "S-ASHA-01", "role": "ASHA", "name": "Meena", "village": "V", "waPhone": ASHA, "state": "Uttar Pradesh"},
            {"staffId": "S-ASHA-RJ", "role": "ASHA", "name": "Sita", "village": "V", "waPhone": "1", "state": "Rajasthan"},
            {"staffId": "S-CHO-01", "role": "CHO", "name": "Anjali (CHO)", "village": "V", "waPhone": CHO},
            {"staffId": "S-BLOCK-01", "role": "BLOCK", "name": "Block officer", "waPhone": BLOCK}]),
        "REFERRALS_TABLE": FakeTable("referralId"),
    }
    ddb, sfn, sent = FakeDdb(tables), FakeSfn(), []
    for mod in (emergency, wa_send):
        monkeypatch.setattr(mod, "_ddb", ddb)
    monkeypatch.setattr(emergency, "_sfn", sfn)
    monkeypatch.setattr(emergency, "_lambda", FakeLambda({"WA_SEND_FN": wa_send.handler}))
    monkeypatch.setattr(wa_send, "_ssm", FakeSsm({"token": "t", "phone_number_id": "1"}))
    monkeypatch.setattr(wa_send, "_secrets", None)
    monkeypatch.setattr(wa_send, "_post", lambda p: (sent.append(p), f"m{len(sent)}")[1])
    return tables, sfn, sent


def call(route, body=None, rid=None):
    ev = {"routeKey": route, "body": json.dumps(body or {}), "pathParameters": {"id": rid} if rid else None}
    r = emergency.handler(ev, None)
    return r["statusCode"], json.loads(r["body"])


def start(eid="R-em000001", line="108", at="2026-12-19T07:42:00+05:30", **over):
    b = {"emergencyId": eid, "personId": "P-002", "ashaId": "S-ASHA-01", "signs": ["cold_unresponsive", "shivering"],
         "line": line, "calledAt": at, **over}
    return call("POST /emergency", b)


def test_start_alerts_cho_and_officer_once_and_starts_the_check(world):
    tables, sfn, sent = world
    code, out = start(location={"lat": 26.8512345, "lon": 80.9512345})
    assert code == 201 and out["alertSent"] is True and out["checkAfterS"] == 120  # demo: 2 min
    assert [m["to"] for m in sent] == [CHO, BLOCK]
    params = [p["text"] for p in sent[0]["template"]["components"][0]["parameters"]]
    assert params == ["Ramdeen (H-12)", "बहुत ठंडा और कोई प्रतिक्रिया नहीं", "07:42", "डेमो नंबर (108)",
                      "https://maps.google.com/?q=26.85123,80.95123"]
    em = tables["REFERRALS_TABLE"].rows["R-em000001"]
    assert em["status"] == "EMERGENCY_OPEN" and em["kind"] == "EMERGENCY"
    assert em["ambulanceCalledAt"] == "2026-12-19T02:12:00+00:00"  # stored in UTC
    assert sfn.started == {"R-em000001": {"referralId": "R-em000001", "checkAfterS": 120}}
    assert [h["line"] for h in out["helplines"]] == ["108", "102", "112"]


def test_queue_retry_is_a_duplicate(world):
    _, _, sent = world
    start()
    code, out = start()
    assert code == 200 and out["duplicate"] is True and len(sent) == 2


def test_one_open_emergency_per_person(world):
    tables, sfn, sent = world
    start()
    code, out = start(eid="R-em000002", line="112", at="2026-12-19T07:45:00+05:30")
    assert code == 200 and out["reused"] is True and out["emergencyId"] == "R-em000001"
    assert len(sent) == 2 and len(sfn.started) == 1  # nobody alerted twice
    assert [c["line"] for c in tables["REFERRALS_TABLE"].rows["R-em000001"]["calls"]] == ["108", "112"]
    start(eid="R-em000002", line="112", at="2026-12-19T07:45:00+05:30")  # retry of the reused start
    assert len(tables["REFERRALS_TABLE"].rows["R-em000001"]["calls"]) == 2


def test_button_only_emergency_and_household_location(world):
    _, _, sent = world
    start(signs=[])
    params = [p["text"] for p in sent[0]["template"]["components"][0]["parameters"]]
    assert params[1] == "आपातकाल बटन दबाया गया" and params[4] == "https://maps.google.com/?q=26.85100,80.95100"


def test_no_phone_number_in_the_alert(world):
    _, _, sent = world
    start()
    text = json.dumps([m["template"] for m in sent], ensure_ascii=False)
    for phone in (CHO, BLOCK, ASHA):
        assert phone not in text


def test_later_call_is_recorded_without_a_second_alert(world):
    tables, _, sent = world
    start()
    code, _ = call("POST /emergency/{id}/called", {"line": "112", "calledAt": "2026-12-19T07:50:00+05:30"}, "R-em000001")
    assert code == 200 and len(sent) == 2
    assert len(tables["REFERRALS_TABLE"].rows["R-em000001"]["calls"]) == 2


def test_reached_hospital_closes_it_and_the_check_is_skipped(world):
    tables, _, sent = world
    start()
    code, out = call("POST /emergency/{id}/hospital", {"reached": True, "actorId": "S-ASHA-01"}, "R-em000001")
    assert code == 200 and out["status"] == "COMPLETED"
    assert call("POST /emergency/{id}/hospital", {"reached": True}, "R-em000001")[0] == 200  # retry
    assert call("POST /emergency/{id}/hospital", {"reached": False, "reason": "fog"}, "R-em000001")[0] == 409
    assert wa_send.handler({"action": "hospital_check", "referralId": "R-em000001"}, None)["skipped"] == "answered"
    assert len(sent) == 2


def test_not_reached_needs_a_reason(world):
    start()
    assert call("POST /emergency/{id}/hospital", {"reached": False}, "R-em000001")[0] == 400
    code, out = call("POST /emergency/{id}/hospital", {"reached": False, "reason": "no_transport"}, "R-em000001")
    assert code == 200 and out["status"] == "NOT_COMPLETED"


def test_unanswered_check_reminds_cho_and_officer(world):
    tables, _, sent = world
    start()
    out = wa_send.handler({"action": "hospital_check", "referralId": "R-em000001"}, None)
    assert out["ok"] and [m["to"] for m in sent[2:]] == [CHO, BLOCK] and sent[2]["type"] == "text"
    assert "Ramdeen (H-12)" in sent[2]["text"]["body"] and "hospitalReminderAt" in tables["REFERRALS_TABLE"].rows["R-em000001"]


def test_rajasthan_gets_104(world):
    code, out = start(ashaId="S-ASHA-RJ")
    assert [h["line"] for h in out["helplines"]] == ["108", "104", "112"]


@pytest.mark.parametrize("over", [
    {"line": "100"}, {"calledAt": "2026-12-19T07:42:00"}, {"emergencyId": "E-1"},
    {"location": {"lat": 200, "lon": 1}}, {"signs": "blue_lips"},
])
def test_bad_starts_are_refused(world, over):
    assert start(**over)[0] == 400


def test_unknown_person_is_404(world):
    assert start(personId="P-nope")[0] == 404


def test_emergency_sign_hindi_matches_the_rules_file():
    rules = json.loads((ROOT / "backend/functions/visits/triage_rules.json").read_text(encoding="utf-8"))
    assert wa_send.EMERGENCY_SIGNS_HI == {s["id"]: s["hi"] for s in rules["emergencySigns"]["signs"]}


# ---------------------------------------------------------------- failed alerts (A's PR #8 review)

def fail_sends(monkeypatch, why="no_token"):
    def boom(_payload):
        raise wa_send.SendError(None, why)
    monkeypatch.setattr(wa_send, "_post", boom)


def test_failed_alert_says_so_and_is_tried_again_on_the_next_call(world, monkeypatch):
    tables, _, sent = world
    good_post = wa_send._post
    fail_sends(monkeypatch)
    code, out = start()
    assert code == 201 and out["alertSent"] is False
    em = tables["REFERRALS_TABLE"].rows["R-em000001"]
    assert "alertQueuedAt" not in em and "alertSentAt" not in em  # free to try again

    monkeypatch.setattr(wa_send, "_post", good_post)
    code, out = call("POST /emergency/{id}/called", {"line": "112", "calledAt": "2026-12-19T07:44:00+05:30"}, "R-em000001")
    assert code == 200 and out["alertSent"] is True
    assert [m["to"] for m in sent] == [CHO, BLOCK]
    call("POST /emergency/{id}/called", {"line": "102", "calledAt": "2026-12-19T07:46:00+05:30"}, "R-em000001")
    assert len(sent) == 2  # sent once it worked, never again


def test_resending_the_start_retries_a_failed_alert(world, monkeypatch):
    _, _, sent = world
    good_post = wa_send._post
    fail_sends(monkeypatch)
    assert start()[1]["alertSent"] is False
    monkeypatch.setattr(wa_send, "_post", good_post)
    code, out = start()  # the phone's "send the alert again", or a queue retry
    assert code == 200 and out["duplicate"] is True and out["alertSent"] is True and len(sent) == 2


def test_duplicate_and_reused_answers_report_the_stored_alert(world):
    _, _, sent = world
    start()
    assert start()[1]["alertSent"] is True  # duplicate: read from alertSentAt, not sent again
    out = start(eid="R-em000002", line="112", at="2026-12-19T07:45:00+05:30")[1]
    assert out["reused"] is True and out["alertSent"] is True and len(sent) == 2


def test_nobody_to_alert_is_not_sent(world):
    tables, _, sent = world
    for sid in ("S-CHO-01", "S-BLOCK-01"):
        del tables["STAFF_TABLE"].rows[sid]["waPhone"]
    code, out = start()
    assert code == 201 and out["alertSent"] is False and sent == []
    assert "alertQueuedAt" not in tables["REFERRALS_TABLE"].rows["R-em000001"]


def test_a_stale_claim_from_a_dead_request_is_taken_over(world):
    tables, _, sent = world
    start()
    em = tables["REFERRALS_TABLE"].rows["R-em000001"]
    del em["alertSentAt"]
    em["alertQueuedAt"] = "2026-01-01T00:00:00+00:00"  # long ago: that request died mid-send
    sent.clear()
    assert start()[1]["alertSent"] is True and len(sent) == 2


def test_a_fresh_claim_is_not_sent_twice(world):
    tables, _, sent = world
    start()
    em = tables["REFERRALS_TABLE"].rows["R-em000001"]
    del em["alertSentAt"]
    em["alertQueuedAt"] = emergency._now()  # another request is sending right now
    sent.clear()
    assert start()[1]["alertSent"] is False and sent == []
