"""waSendFn, waWebhookFn and referralsFn, wired together on in-memory fakes. No AWS or network calls.

Run:  uv run --with pytest --with boto3 pytest backend/tests -q
"""
import hashlib
import hmac
import json
import os

import pytest

os.environ.setdefault("AWS_DEFAULT_REGION", "ap-southeast-2")
for env in ("PEOPLE_TABLE", "STAFF_TABLE", "REFERRALS_TABLE", "WAEVENTS_TABLE", "WA_SEND_FN", "REFERRALS_FN"):
    os.environ.setdefault(env, env)

from fakes import FakeDdb, FakeLambda, FakeSfn, FakeSsm, FakeTable, load  # noqa: E402

wa_send = load("wa_send_app", "wa_send")
wa_webhook = load("wa_webhook_app", "wa_webhook")
referrals = load("referrals_app", "referrals")

ASHA_PHONE, BLOCK_PHONE, CHO_PHONE = "919800000003", "919800000002", "919800000001"
SECRET = "test-app-secret"


class World:
    def __init__(self, tables, sent, sfn, lam):
        self.tables, self.sent, self.sfn, self.lam = tables, sent, sfn, lam

    def ref(self, rid="R-abc123"):
        return self.tables["REFERRALS_TABLE"].rows[rid]

    def to(self):
        return [m["to"] for m in self.sent]


@pytest.fixture
def world(monkeypatch):
    tables = {
        "PEOPLE_TABLE": FakeTable("personId", [
            {"personId": "P-001", "householdId": "H-07", "firstName": "Baby of Sunita",
             "ageGroup": "lt2m", "village": "DEMO-RAMPUR", "villageName": "Rampur (demo village)"}]),
        "STAFF_TABLE": FakeTable("staffId", [
            {"staffId": "S-ASHA-01", "role": "ASHA", "name": "Meena", "village": "DEMO-RAMPUR", "waPhone": ASHA_PHONE},
            {"staffId": "S-CHO-01", "role": "CHO", "name": "Dr. Anjali (CHO)", "village": "DEMO-RAMPUR",
             "waPhone": "+" + CHO_PHONE},
            {"staffId": "S-BLOCK-01", "role": "BLOCK", "name": "Block officer", "waPhone": BLOCK_PHONE}]),
        "REFERRALS_TABLE": FakeTable("referralId", [
            {"referralId": "R-abc123", "personId": "P-001", "ashaId": "S-ASHA-01", "village": "DEMO-RAMPUR",
             "triage": "RED", "status": "PENDING_CHO", "countForTriage": 64,
             "createdAt": "2026-12-18T02:00:00+00:00"}]),
        "WAEVENTS_TABLE": FakeTable("messageId"),
    }
    ddb, sfn = FakeDdb(tables), FakeSfn()
    lam = FakeLambda({"WA_SEND_FN": wa_send.handler, "REFERRALS_FN": referrals.handler})
    for mod in (wa_send, wa_webhook, referrals):
        monkeypatch.setattr(mod, "_ddb", ddb)
    monkeypatch.setattr(wa_send, "_ssm", FakeSsm({"token": "tok", "phone_number_id": "123"}))
    monkeypatch.setattr(wa_webhook, "_ssm", FakeSsm({"app_secret": SECRET, "verify_token": "vt"}))
    monkeypatch.setattr(wa_send, "_secrets", None)
    monkeypatch.setattr(wa_webhook, "_secrets", None)
    monkeypatch.setattr(referrals, "_sfn", sfn)
    monkeypatch.setattr(referrals, "_lambda", lam)
    monkeypatch.setattr(wa_webhook, "_lambda", lam)

    sent = []

    def fake_post(payload):
        sent.append(payload)
        return f"m{len(sent)}"

    monkeypatch.setattr(wa_send, "_post", fake_post)
    return World(tables, sent, sfn, lam)


def notify(world, token="TT"):
    """ReferralFlow NotifyCHO."""
    return wa_send.handler({"action": "case_alert", "referralId": "R-abc123", "triage": "RED", "taskToken": token}, None)


def _signed(payload: dict, secret=SECRET) -> dict:
    body = json.dumps(payload)
    sig = "sha256=" + hmac.new(secret.encode(), body.encode(), hashlib.sha256).hexdigest()
    return {"routeKey": "POST /whatsapp/webhook", "requestContext": {"http": {"method": "POST"}},
            "headers": {"X-Hub-Signature-256": sig}, "body": body, "isBase64Encoded": False}


def tap(msg_id, payload, sender=CHO_PHONE, shape="button"):
    msg = {"id": msg_id, "from": sender, "type": shape}
    if shape == "button":
        msg["button"] = {"payload": payload, "text": "आज लाएँ"}
    else:
        msg["interactive"] = {"type": "button_reply", "button_reply": {"id": payload, "title": "आज लाएँ"}}
    ev = {"object": "whatsapp_business_account",
          "entry": [{"changes": [{"field": "messages", "value": {"messages": [msg]}}]}]}
    return wa_webhook.handler(_signed(ev), None)


# ------------------------------------------------------------------ waSendFn

def test_case_alert_saves_token_and_sends_template(world):
    assert notify(world) == {"ok": True, "messageId": "m1"}
    ref = world.ref()
    assert ref["taskToken"] == "TT" and ref["choId"] == "S-CHO-01" and ref["waMessageIds"] == ["m1"]

    msg = world.sent[0]
    assert msg["to"] == CHO_PHONE and msg["template"]["name"] == "kavach_case_alert"
    body, *buttons = msg["template"]["components"]
    assert [p["text"] for p in body["parameters"]] == [
        "Baby of Sunita (H-07)", "2 महीने से कम", "64", "🔴 गंभीर (RED)", "Meena, Rampur (demo village)"]
    assert [b["parameters"][0]["payload"] for b in buttons] == ["R-abc123:BRING", "R-abc123:HOME", "R-abc123:ESC"]


def test_case_alert_falls_back_to_interactive_when_template_not_approved(world, monkeypatch):
    out = []

    def fake_post(payload):
        out.append(payload)
        if payload["type"] == "template":
            raise wa_send.SendError(132001, "meta_error")
        return "m-free"

    monkeypatch.setattr(wa_send, "_post", fake_post)
    assert notify(world)["ok"] and out[1]["type"] == "interactive"
    assert [b["reply"]["id"] for b in out[1]["interactive"]["action"]["buttons"]] == [
        "R-abc123:BRING", "R-abc123:HOME", "R-abc123:ESC"]
    assert "Baby of Sunita (H-07)" in out[1]["interactive"]["body"]["text"]


def test_send_failure_keeps_token_and_does_not_raise(world, monkeypatch):
    def boom(payload):
        raise wa_send.SendError(131047, "meta_error")

    monkeypatch.setattr(wa_send, "_post", boom)
    assert notify(world) == {"ok": False, "reason": "meta_error", "code": 131047}
    assert world.ref()["taskToken"] == "TT"  # the dashboard can still reply


def test_messages_carry_no_phone_numbers(world):
    notify(world)
    params = json.dumps(world.sent[0]["template"]["components"], ensure_ascii=False)
    assert CHO_PHONE not in params and ASHA_PHONE not in params


def test_clean_strips_newlines_and_long_spaces():
    assert wa_send.clean("a\nb\tc      d") == "a b c   d"


def test_wa_send_refuses_api_calls():
    assert wa_send.handler({"routeKey": "POST /x", "action": "text"}, None)["statusCode"] == 404


# ------------------------------------------------------------------ webhook basics

def test_verify_handshake(world):
    ok = {"requestContext": {"http": {"method": "GET"}},
          "queryStringParameters": {"hub.mode": "subscribe", "hub.verify_token": "vt", "hub.challenge": "42"}}
    assert wa_webhook.handler(ok, None) == {"statusCode": 200, "headers": {"content-type": "text/plain"}, "body": "42"}
    bad = {**ok, "queryStringParameters": {**ok["queryStringParameters"], "hub.verify_token": "nope"}}
    assert wa_webhook.handler(bad, None)["statusCode"] == 403


def test_bad_signature_is_refused(world):
    notify(world)
    ev = _signed({"entry": []}, secret="wrong")
    assert wa_webhook.handler(ev, None)["statusCode"] == 401


def test_text_messages_and_statuses_are_ignored(world):
    ev = {"entry": [{"changes": [{"field": "messages", "value": {
        "messages": [{"id": "w9", "from": CHO_PHONE, "type": "text", "text": {"body": "Hi"}}],
        "statuses": [{"id": "m1", "status": "delivered"}]}}]}]}
    assert wa_webhook.handler(_signed(ev), None)["statusCode"] == 200
    assert world.lam.calls == []


# ------------------------------------------------------------------ the loop: tap -> flow -> ASHA

@pytest.mark.parametrize("shape", ["button", "interactive"])
def test_cho_tap_resumes_flow_and_asha_gets_reply(world, shape):
    notify(world)
    assert tap("w1", "R-abc123:BRING", shape=shape)["statusCode"] == 200
    assert world.sfn.calls == [("TT", {"decision": "BRING"})]
    ref = world.ref()
    assert ref["status"] == "ADVISED" and ref["choAction"] == "BRING" and ref["pathway"] == "CENTRE_VISIT"
    assert ref["choVia"] == "whatsapp" and ref["choActorId"] == "S-CHO-01" and "taskToken" not in ref
    assert [h["status"] for h in ref["statusHistory"]] == ["ADVISED"]

    # Step Functions resumes: RecordAdvice sends the reply, once even if retried.
    referrals.handler({"action": "record_advice", "execution": {"referralId": "R-abc123", "cho": {"decision": "BRING"}}}, None)
    referrals.handler({"action": "record_advice", "execution": {"referralId": "R-abc123"}}, None)
    assert world.to() == [CHO_PHONE, ASHA_PHONE]
    assert world.sent[1]["template"]["name"] == "kavach_cho_reply"
    assert world.sent[1]["template"]["components"][0]["parameters"][1]["text"] == "आज ही उप-स्वास्थ्य केंद्र लाएँ।"


def test_duplicate_delivery_and_second_tap_are_ignored(world):
    notify(world)
    tap("w1", "R-abc123:HOME")
    tap("w1", "R-abc123:HOME")  # Meta retry
    tap("w2", "R-abc123:ESC")   # second button
    assert world.sfn.calls == [("TT", {"decision": "HOME"})]
    assert world.ref()["choAction"] == "HOME"


@pytest.mark.parametrize("sender", [ASHA_PHONE, BLOCK_PHONE, "910000000000"])
def test_only_the_cho_may_answer_a_waiting_case(world, sender):
    notify(world)
    assert tap("w1", "R-abc123:BRING", sender=sender)["statusCode"] == 200
    assert world.sfn.calls == [] and world.ref()["status"] == "PENDING_CHO"


@pytest.mark.parametrize("payload", ["R-abc123:MAYBE", "hello", "R-nope:BRING"])
def test_bad_or_unknown_payloads_do_nothing(world, payload):
    notify(world)
    assert tap("w1", payload)["statusCode"] == 200
    assert world.sfn.calls == []


# ------------------------------------------------------------------ SLA, late answers, follow-up

def test_sla_escalation_then_late_answer_from_block_officer(world):
    notify(world)
    wa_send.handler({"action": "sla_escalation", "referralId": "R-abc123", "triage": "RED"}, None)
    ref = world.ref()
    assert ref["status"] == "ESCALATED_SLA" and "taskToken" not in ref
    assert world.sent[1]["to"] == BLOCK_PHONE and world.sent[1]["template"]["name"] == "kavach_sla_escalation"
    assert world.sent[1]["template"]["components"][0]["parameters"][3]["text"] == "1 मिनट"  # demo SLA

    # RecordAdvice after the timeout has nothing to send yet.
    referrals.handler({"action": "record_advice", "execution": {"referralId": "R-abc123"}}, None)
    assert len(world.sent) == 2

    # The block officer answers late: recorded, and the ASHA hears it at once (no token to resume).
    tap("w1", "R-abc123:HOME", sender=BLOCK_PHONE)
    ref = world.ref()
    assert ref["status"] == "ADVISED" and ref["choActorId"] == "S-BLOCK-01" and world.sfn.calls == []
    assert world.sent[2]["to"] == ASHA_PHONE and world.sent[2]["template"]["name"] == "kavach_cho_reply"


def test_no_escalation_if_cho_answered_first(world):
    notify(world)
    tap("w1", "R-abc123:BRING")
    out = wa_send.handler({"action": "sla_escalation", "referralId": "R-abc123", "triage": "RED"}, None)
    assert out["skipped"] == "already_answered" and BLOCK_PHONE not in world.to()
    assert world.ref()["status"] == "ADVISED"


def test_tap_racing_the_timeout_still_reaches_the_asha(world):
    notify(world)
    world.sfn.error = "TaskTimedOut"
    tap("w1", "R-abc123:BRING")
    assert world.ref()["status"] == "ADVISED" and world.to()[-1] == ASHA_PHONE


def test_followup_moves_to_follow_up_due(world):
    notify(world)
    tap("w1", "R-abc123:HOME")
    wa_send.handler({"action": "followup", "referralId": "R-abc123"}, None)
    ref = world.ref()
    assert ref["status"] == "FOLLOW_UP_DUE"
    assert [h["status"] for h in ref["statusHistory"]] == ["ADVISED", "FOLLOW_UP_DUE"]
    assert world.sent[-1]["to"] == ASHA_PHONE and world.sent[-1]["template"]["name"] == "kavach_followup"


def test_no_followup_reminder_once_the_case_is_closed(world):
    notify(world)
    tap("w1", "R-abc123:HOME")
    world.ref()["status"] = "COMPLETED"
    sent = len(world.sent)
    assert wa_send.handler({"action": "followup", "referralId": "R-abc123"}, None) == {"ok": True, "skipped": "closed"}
    assert world.ref()["status"] == "COMPLETED" and len(world.sent) == sent


# ------------------------------------------------------------------ referralsFn HTTP routes

def http(route, query=None, body=None, rid=None):
    ev = {"routeKey": route, "queryStringParameters": query, "pathParameters": {"id": rid} if rid else None,
          "body": json.dumps(body) if body is not None else None}
    r = referrals.handler(ev, None)
    return r["statusCode"], json.loads(r["body"])


def test_dashboard_reply_uses_the_same_path(world):
    notify(world)
    code, out = http("POST /referrals/{id}/reply", body={"decision": "ESC", "actorId": "S-CHO-01"}, rid="R-abc123")
    assert code == 200 and out["resumedFlow"] is True
    assert world.sfn.calls == [("TT", {"decision": "ESC"})] and world.ref()["choVia"] == "dashboard"
    code, out = http("POST /referrals/{id}/reply", body={"decision": "HOME", "actorId": "S-CHO-01"}, rid="R-abc123")
    assert code == 409 and out["reason"] == "already_answered"


@pytest.mark.parametrize("body,code,reason", [
    ({"decision": "MAYBE", "actorId": "S-CHO-01"}, 400, "bad_request"),
    ({"decision": "BRING", "actorId": "S-ASHA-01"}, 403, "not_allowed"),
    ({"decision": "BRING", "actorId": "S-BLOCK-01"}, 403, "not_allowed"),
])
def test_dashboard_reply_refusals(world, body, code, reason):
    notify(world)
    assert http("POST /referrals/{id}/reply", body=body, rid="R-abc123")[0] == code
    assert world.ref()["status"] == "PENDING_CHO"


def test_block_view_list_sorted_and_without_token(world):
    rows = world.tables["REFERRALS_TABLE"].rows
    rows["R-y1"] = {"referralId": "R-y1", "personId": "P-001", "triage": "YELLOW", "status": "PENDING_CHO",
                    "createdAt": "2026-12-18T01:00:00+00:00", "ashaId": "S-ASHA-01"}
    rows["R-r2"] = {"referralId": "R-r2", "personId": "P-001", "triage": "RED", "status": "PENDING_CHO",
                    "createdAt": "2026-12-18T03:00:00+00:00", "ashaId": "S-ASHA-01"}
    notify(world)
    code, out = http("GET /referrals", query={"status": "PENDING_CHO"})
    assert code == 200
    assert [r["referralId"] for r in out["referrals"]] == ["R-abc123", "R-r2", "R-y1"]  # RED by wait, then YELLOW
    assert all("taskToken" not in r for r in out["referrals"])
    assert all("waMessageIds" not in r for r in out["referrals"])  # a WhatsApp message id has the phone number inside
    assert out["referrals"][0]["person"]["householdId"] == "H-07"


def test_asha_list(world):
    code, out = http("GET /referrals", query={"asha": "S-ASHA-01"})
    assert code == 200 and [r["referralId"] for r in out["referrals"]] == ["R-abc123"]
    assert http("GET /referrals", query={"asha": "S-ASHA-99"})[1]["referrals"] == []
    assert http("GET /referrals")[0] == 400
    assert http("GET /referrals", query={"status": "NOPE"})[0] == 400


def test_log_escalation(world):
    assert referrals.handler({"action": "log_escalation", "referralId": "R-abc123"}, None) == {"ok": True}
    assert "doctorEscalatedAt" in world.ref()


def test_failed_tap_is_retried_not_lost(world, monkeypatch):
    # PR #6 review: if referralsFn fails, the id must be forgotten and Meta asked to retry.
    notify(world)
    real = referrals.apply_decision

    def boom(*a, **k):
        raise RuntimeError("dynamodb hiccup")

    monkeypatch.setattr(referrals, "apply_decision", boom)
    assert tap("w1", "R-abc123:BRING")["statusCode"] == 500
    assert "w1" not in world.tables["WAEVENTS_TABLE"].rows and world.sfn.calls == []

    monkeypatch.setattr(referrals, "apply_decision", real)
    assert tap("w1", "R-abc123:BRING")["statusCode"] == 200  # Meta's retry of the same message
    assert world.sfn.calls == [("TT", {"decision": "BRING"})]


def test_refused_tap_is_not_retried(world):
    notify(world)
    assert tap("w1", "R-abc123:BRING", sender=ASHA_PHONE)["statusCode"] == 200  # not the CHO: final
    assert "w1" in world.tables["WAEVENTS_TABLE"].rows


# ------------------------------------------------------------------ watchlist (from watchlistFn)

WL_PARAMS = ["5", "1. Baby of Sunita (H-07), 2. Ramdeen (H-12)", "https://app.example/"]


def wl_send(**changes):
    event = {"action": "watchlist", "staffId": "S-ASHA-01", "villageDate": "DEMO-RAMPUR#2026-12-18",
             "template": "kavach_watchlist", "params": WL_PARAMS, **changes}
    return wa_send.handler(event, None)


def test_watchlist_sends_the_template_to_the_asha(world):
    out = wl_send()
    assert out == {"ok": True, "messageId": "m1"}
    (msg,) = world.sent
    assert msg["to"] == ASHA_PHONE and msg["type"] == "template"
    assert msg["template"]["name"] == "kavach_watchlist"
    (body,) = msg["template"]["components"]  # no buttons
    assert [p["text"] for p in body["parameters"]] == WL_PARAMS


def test_watchlist_falls_back_to_free_form_when_template_not_approved(world, monkeypatch):
    sent = []

    def fake_post(payload):
        if payload["type"] == "template":
            raise wa_send.SendError(132001, "meta_error")
        sent.append(payload)
        return "m-free"

    monkeypatch.setattr(wa_send, "_post", fake_post)
    assert wl_send() == {"ok": True, "messageId": "m-free"}
    text = sent[0]["text"]["body"]
    assert "5°C" in text and WL_PARAMS[1] in text and WL_PARAMS[2] in text and "{" not in text


@pytest.mark.parametrize("changes, reason", [
    ({"staffId": "S-NOBODY"}, "asha_not_found"),
    ({"staffId": "S-CHO-01"}, "asha_not_found"),  # only ever to the ASHA
    ({"params": WL_PARAMS[:2]}, "bad_request"),
    ({"template": "kavach_case_alert"}, "bad_request"),
])
def test_watchlist_refuses_bad_requests_without_sending(world, changes, reason):
    assert wl_send(**changes) == {"ok": False, "reason": reason}
    assert world.sent == []


def test_watchlist_failed_send_answers_not_ok(world, monkeypatch):
    def boom(payload):
        raise wa_send.SendError(131047, "meta_error")

    monkeypatch.setattr(wa_send, "_post", boom)
    out = wl_send()
    assert out["ok"] is False and out["reason"] == "meta_error"  # watchlistFn releases its claim on this


def test_watchlistfn_and_wasendfn_together_send_once_per_list(world, monkeypatch):
    """A's watchlistFn (PR #12) calling this waSendFn: one message, and a re-run sends no second."""
    import sys
    from datetime import datetime, timezone
    from pathlib import Path

    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "functions" / "watchlist"))
    for env in ("VISITS_TABLE", "WATCHLISTS_TABLE"):
        os.environ.setdefault(env, env)
    wl_app = load("watchlist_app_wa", "watchlist")
    now = datetime(2026, 12, 18, 12, 30, tzinfo=timezone.utc)  # 18:00 IST
    p001 = world.tables["PEOPLE_TABLE"].rows["P-001"]
    p001.update(lastTriage="RED", lat=26.85, lon=80.95, conditions=[], lastVisitAt="2026-12-16T00:00:00+00:00")
    world.tables["STAFF_TABLE"].rows["S-ASHA-01"]["availableMin"] = 180
    world.tables["VISITS_TABLE"] = FakeTable("visitId")
    world.tables["WATCHLISTS_TABLE"] = FakeTable("villageDate")
    monkeypatch.setattr(wl_app, "_ddb", wa_send._ddb)
    monkeypatch.setattr(wl_app, "_lambda", FakeLambda({os.environ["WA_SEND_FN"]: wa_send.handler}))
    monkeypatch.setattr(wl_app, "_now", lambda: now)
    monkeypatch.setattr(wl_app, "APP_URL", "https://app.example/")
    monkeypatch.setattr(wl_app, "DEMO_MODE", True)

    first = wl_app.handler({"action": "generate", "village": "DEMO-RAMPUR", "simulateMinC": 5}, None)
    assert first["sent"] is True and first["tier1"] == 1
    again = wl_app.handler({"action": "generate", "village": "DEMO-RAMPUR", "simulateMinC": 5}, None)
    assert again["sent"] is False and again["send"] == "already_sent"
    (msg,) = world.sent
    assert msg["to"] == ASHA_PHONE and msg["template"]["name"] == "kavach_watchlist"
    params = [p["text"] for p in msg["template"]["components"][0]["parameters"]]
    assert params == ["5", "1. Baby of Sunita (H-07)", "https://app.example/"]
