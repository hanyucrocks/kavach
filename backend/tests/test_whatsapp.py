"""waSendFn and waWebhookFn with DynamoDB, SSM, Step Functions and Meta faked. No AWS or network calls.

Run:  uv run --with pytest --with boto3 pytest backend/tests -q
"""
import hashlib
import hmac
import importlib.util
import json
import os
import re
from pathlib import Path

import pytest
from botocore.exceptions import ClientError

os.environ.setdefault("AWS_DEFAULT_REGION", "ap-southeast-2")
for env in ("PEOPLE_TABLE", "STAFF_TABLE", "REFERRALS_TABLE", "WAEVENTS_TABLE"):
    os.environ.setdefault(env, env)

FUNCS = Path(__file__).resolve().parents[1] / "functions"


def _load(name: str, folder: str):
    spec = importlib.util.spec_from_file_location(name, FUNCS / folder / "app.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


wa_send = _load("wa_send_app", "wa_send")
wa_webhook = _load("wa_webhook_app", "wa_webhook")

CHO_PHONE = "919800000001"
SECRET = "test-app-secret"


# ------------------------------------------------------------------ fakes

def _ccf():
    return ClientError({"Error": {"Code": "ConditionalCheckFailedException"}}, "Op")


class FakeTable:
    """Enough of a DynamoDB Table for these two functions."""

    def __init__(self, key, rows=()):
        self.key, self.rows = key, {r[key]: dict(r) for r in rows}

    def get_item(self, Key):
        row = self.rows.get(Key[self.key])
        return {"Item": dict(row)} if row else {}

    def put_item(self, Item, ConditionExpression=None):
        if ConditionExpression and Item[self.key] in self.rows:
            raise _ccf()
        self.rows[Item[self.key]] = dict(Item)

    def scan(self, FilterExpression=None, **_):
        # Only used for role lookups: Attr("role").eq(x)
        role = FilterExpression.get_expression()["values"][1]
        return {"Items": [dict(r) for r in self.rows.values() if r.get("role") == role]}

    def update_item(self, Key, UpdateExpression, ExpressionAttributeValues,
                    ConditionExpression=None, ExpressionAttributeNames=None):
        row = self.rows[Key[self.key]]
        v = ExpressionAttributeValues
        if ConditionExpression:
            if row.get("status") != v[":pending"]:
                raise _ccf()
            if ":t" in v and "taskToken =" in ConditionExpression and row.get("taskToken") != v[":t"]:
                raise _ccf()
        names = {"#s": "status", **(ExpressionAttributeNames or {})}
        set_part, _, remove_part = UpdateExpression.partition(" REMOVE ")
        for clause in re.split(r",\s*(?![^()]*\))", set_part[len("SET "):]):
            field, expr = (s.strip() for s in clause.split(" = ", 1))
            field = names.get(field, field)
            if expr.startswith("list_append"):
                row[field] = row.get(field, []) + v[":m"]
            else:
                row[field] = v[expr]
        for field in filter(None, (f.strip() for f in remove_part.split(","))):
            row.pop(field, None)


class FakeDdb:
    def __init__(self, tables):
        self.tables = tables

    def Table(self, name):
        return self.tables[name]


class FakeSsm:
    def __init__(self, values):
        self.values = values

    def get_parameters(self, Names, WithDecryption):
        return {"Parameters": [{"Name": n, "Value": self.values[n.rsplit("/", 1)[1]]}
                               for n in Names if n.rsplit("/", 1)[1] in self.values]}


class FakeSfn:
    def __init__(self, error=None):
        self.calls, self.error = [], error

    def send_task_success(self, taskToken, output):
        if self.error:
            raise ClientError({"Error": {"Code": self.error}}, "SendTaskSuccess")
        self.calls.append((taskToken, json.loads(output)))


@pytest.fixture
def db(monkeypatch):
    tables = {
        "PEOPLE_TABLE": FakeTable("personId", [
            {"personId": "P-001", "householdId": "H-07", "firstName": "Baby of Sunita",
             "ageGroup": "lt2m", "village": "DEMO-RAMPUR", "villageName": "Rampur (demo village)"}]),
        "STAFF_TABLE": FakeTable("staffId", [
            {"staffId": "S-ASHA-01", "role": "ASHA", "name": "Meena", "village": "DEMO-RAMPUR", "waPhone": "919800000003"},
            {"staffId": "S-CHO-01", "role": "CHO", "name": "Dr. Anjali (CHO)", "village": "DEMO-RAMPUR", "waPhone": CHO_PHONE},
            {"staffId": "S-BLOCK-01", "role": "BLOCK", "name": "Block officer", "waPhone": "919800000002"}]),
        "REFERRALS_TABLE": FakeTable("referralId", [
            {"referralId": "R-abc123", "personId": "P-001", "ashaId": "S-ASHA-01", "village": "DEMO-RAMPUR",
             "triage": "RED", "status": "PENDING_CHO", "countForTriage": 64}]),
        "WAEVENTS_TABLE": FakeTable("messageId"),
    }
    ddb = FakeDdb(tables)
    monkeypatch.setattr(wa_send, "_ddb", ddb)
    monkeypatch.setattr(wa_webhook, "_ddb", ddb)
    monkeypatch.setattr(wa_send, "_ssm", FakeSsm({"token": "tok", "phone_number_id": "123"}))
    monkeypatch.setattr(wa_webhook, "_ssm", FakeSsm({"app_secret": SECRET, "verify_token": "vt"}))
    monkeypatch.setattr(wa_send, "_secrets", None)
    monkeypatch.setattr(wa_webhook, "_secrets", None)
    return tables


@pytest.fixture
def sent(monkeypatch):
    """Captures what would go to Meta; returns message ids m1, m2, ..."""
    out = []

    def fake_post(payload):
        out.append(payload)
        return f"m{len(out)}"

    monkeypatch.setattr(wa_send, "_post", fake_post)
    return out


# ------------------------------------------------------------------ waSendFn

def test_case_alert_saves_token_and_sends_template(db, sent):
    r = wa_send.handler({"action": "case_alert", "referralId": "R-abc123", "triage": "RED", "taskToken": "TT"}, None)
    assert r == {"ok": True, "messageId": "m1"}
    ref = db["REFERRALS_TABLE"].rows["R-abc123"]
    assert ref["taskToken"] == "TT" and ref["choId"] == "S-CHO-01" and ref["waMessageIds"] == ["m1"]

    msg = sent[0]
    assert msg["to"] == CHO_PHONE and msg["template"]["name"] == "kavach_case_alert"
    body, *buttons = msg["template"]["components"]
    texts = [p["text"] for p in body["parameters"]]
    assert texts == ["Baby of Sunita (H-07)", "2 महीने से कम", "64", "🔴 गंभीर (RED)", "Meena, Rampur (demo village)"]
    assert [b["parameters"][0]["payload"] for b in buttons] == ["R-abc123:BRING", "R-abc123:HOME", "R-abc123:ESC"]


def test_case_alert_falls_back_to_interactive_when_template_not_approved(db, monkeypatch):
    out = []

    def fake_post(payload):
        out.append(payload)
        if payload["type"] == "template":
            raise wa_send.SendError(132001, "meta_error")
        return "m-free"

    monkeypatch.setattr(wa_send, "_post", fake_post)
    r = wa_send.handler({"action": "case_alert", "referralId": "R-abc123", "triage": "RED", "taskToken": "TT"}, None)
    assert r["ok"] and out[1]["type"] == "interactive"
    ids = [b["reply"]["id"] for b in out[1]["interactive"]["action"]["buttons"]]
    assert ids == ["R-abc123:BRING", "R-abc123:HOME", "R-abc123:ESC"]
    assert "Baby of Sunita (H-07)" in out[1]["interactive"]["body"]["text"]


def test_send_failure_keeps_token_and_does_not_raise(db, monkeypatch):
    def boom(payload):
        raise wa_send.SendError(131047, "meta_error")

    monkeypatch.setattr(wa_send, "_post", boom)
    r = wa_send.handler({"action": "case_alert", "referralId": "R-abc123", "triage": "RED", "taskToken": "TT"}, None)
    assert r == {"ok": False, "reason": "meta_error", "code": 131047}
    assert db["REFERRALS_TABLE"].rows["R-abc123"]["taskToken"] == "TT"  # dashboard can still reply


def test_sla_escalation_goes_to_block_officer_and_clears_token(db, sent):
    db["REFERRALS_TABLE"].rows["R-abc123"]["taskToken"] = "TT"
    wa_send.handler({"action": "sla_escalation", "referralId": "R-abc123", "triage": "RED"}, None)
    ref = db["REFERRALS_TABLE"].rows["R-abc123"]
    assert ref["status"] == "ESCALATED" and "taskToken" not in ref
    assert sent[0]["to"] == "919800000002" and sent[0]["template"]["name"] == "kavach_sla_escalation"
    texts = [p["text"] for p in sent[0]["template"]["components"][0]["parameters"]]
    assert texts[3] == "1 मिनट"  # demo-mode SLA


def test_cho_reply_and_followup_go_to_the_asha(db, sent):
    wa_send.handler({"action": "cho_reply", "referralId": "R-abc123", "decision": "BRING"}, None)
    wa_send.handler({"action": "followup", "referralId": "R-abc123"}, None)
    assert [m["to"] for m in sent] == ["919800000003", "919800000003"]
    assert sent[0]["template"]["components"][0]["parameters"][1]["text"] == "आज ही उप-स्वास्थ्य केंद्र लाएँ।"
    assert sent[1]["template"]["name"] == "kavach_followup"


def test_messages_carry_no_phone_numbers(db, sent):
    wa_send.handler({"action": "case_alert", "referralId": "R-abc123", "triage": "RED", "taskToken": "TT"}, None)
    params = json.dumps(sent[0]["template"]["components"], ensure_ascii=False)
    assert CHO_PHONE not in params and "919800000003" not in params


def test_clean_strips_newlines_and_long_spaces():
    assert wa_send.clean("a\nb\tc      d") == "a b c   d"


def test_wa_send_refuses_api_calls(db):
    assert wa_send.handler({"routeKey": "POST /x", "action": "text"}, None)["statusCode"] == 404


# ------------------------------------------------------------------ waWebhookFn

def _signed(payload: dict, secret=SECRET) -> dict:
    body = json.dumps(payload)
    sig = "sha256=" + hmac.new(secret.encode(), body.encode(), hashlib.sha256).hexdigest()
    return {"routeKey": "POST /whatsapp/webhook", "requestContext": {"http": {"method": "POST"}},
            "headers": {"X-Hub-Signature-256": sig}, "body": body, "isBase64Encoded": False}


def _button(msg_id, payload, sender=CHO_PHONE, shape="button"):
    msg = {"id": msg_id, "from": sender, "type": shape}
    if shape == "button":
        msg["button"] = {"payload": payload, "text": "आज लाएँ"}
    else:
        msg["interactive"] = {"type": "button_reply", "button_reply": {"id": payload, "title": "आज लाएँ"}}
    return {"object": "whatsapp_business_account",
            "entry": [{"changes": [{"field": "messages", "value": {"messages": [msg]}}]}]}


@pytest.fixture
def waiting(db, monkeypatch):
    db["REFERRALS_TABLE"].rows["R-abc123"].update(taskToken="TT", choId="S-CHO-01")
    sfn = FakeSfn()
    monkeypatch.setattr(wa_webhook, "_sfn", sfn)
    return sfn


def test_verify_handshake(db):
    ok = {"requestContext": {"http": {"method": "GET"}},
          "queryStringParameters": {"hub.mode": "subscribe", "hub.verify_token": "vt", "hub.challenge": "42"}}
    assert wa_webhook.handler(ok, None) == {"statusCode": 200, "headers": {"content-type": "text/plain"}, "body": "42"}
    bad = {**ok, "queryStringParameters": {**ok["queryStringParameters"], "hub.verify_token": "nope"}}
    assert wa_webhook.handler(bad, None)["statusCode"] == 403


def test_bad_signature_is_refused(waiting):
    ev = _signed(_button("w1", "R-abc123:BRING"), secret="wrong")
    assert wa_webhook.handler(ev, None)["statusCode"] == 401
    assert waiting.calls == []


@pytest.mark.parametrize("shape", ["button", "interactive"])
def test_cho_tap_resumes_the_flow(waiting, db, shape):
    r = wa_webhook.handler(_signed(_button("w1", "R-abc123:BRING", shape=shape)), None)
    assert r["statusCode"] == 200
    assert waiting.calls == [("TT", {"decision": "BRING"})]
    ref = db["REFERRALS_TABLE"].rows["R-abc123"]
    assert ref["status"] == "ADVISED" and ref["choAction"] == "BRING" and "taskToken" not in ref


def test_duplicate_delivery_is_ignored(waiting):
    ev = _signed(_button("w1", "R-abc123:HOME"))
    wa_webhook.handler(ev, None)
    wa_webhook.handler(ev, None)
    assert len(waiting.calls) == 1


def test_second_tap_after_answer_is_ignored(waiting):
    wa_webhook.handler(_signed(_button("w1", "R-abc123:HOME")), None)
    wa_webhook.handler(_signed(_button("w2", "R-abc123:ESC")), None)
    assert waiting.calls == [("TT", {"decision": "HOME"})]


def test_tap_from_someone_else_is_refused(waiting, db):
    r = wa_webhook.handler(_signed(_button("w1", "R-abc123:BRING", sender="919800000003")), None)
    assert r["statusCode"] == 200 and waiting.calls == []
    assert db["REFERRALS_TABLE"].rows["R-abc123"]["status"] == "PENDING_CHO"


@pytest.mark.parametrize("payload", ["R-abc123:MAYBE", "hello", "R-nope:BRING"])
def test_bad_or_unknown_payloads_do_nothing(waiting, payload):
    assert wa_webhook.handler(_signed(_button("w1", payload)), None)["statusCode"] == 200
    assert waiting.calls == []


def test_expired_token_after_sla_is_harmless(db, monkeypatch):
    db["REFERRALS_TABLE"].rows["R-abc123"].update(taskToken="TT", choId="S-CHO-01")
    monkeypatch.setattr(wa_webhook, "_sfn", FakeSfn(error="TaskTimedOut"))
    assert wa_webhook.handler(_signed(_button("w1", "R-abc123:BRING")), None)["statusCode"] == 200


def test_status_updates_and_text_messages_are_ignored(waiting):
    text = {"entry": [{"changes": [{"field": "messages", "value": {
        "messages": [{"id": "w9", "from": CHO_PHONE, "type": "text", "text": {"body": "Hi"}}],
        "statuses": [{"id": "m1", "status": "delivered"}]}}]}]}
    assert wa_webhook.handler(_signed(text), None)["statusCode"] == 200
    assert waiting.calls == []
