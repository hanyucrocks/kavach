"""referralsFn: GET /referrals, GET /summary, POST /referrals/{id}/reply, and three internal actions.

Owner: Member B. Contract: docs/SPEC.md §1 and §4.3; statuses and pathways from the v2 draft
(docs/kavach-plan-v2.pdf §8 and §11, PLAN-CHANGES row 28).

Status flow:  PENDING_CHO --CHO taps--> ADVISED --48 h--> FOLLOW_UP_DUE --follow-up visit--> COMPLETED | NOT_COMPLETED
              PENDING_CHO --no reply in SLA--> ESCALATED_SLA --CHO or block officer answers--> ADVISED
Every change appends {status, at, actorId} to statusHistory[].

HTTP routes
  GET  /referrals?status=PENDING_CHO   block view list: RED before YELLOW, longest wait first
  GET  /referrals?asha=S-ASHA-01       the ASHA's referrals, newest first
  GET  /summary?block=DEMO-BLOCK       block view: the homes that need blankets, clothes or safer heating
  POST /referrals/{id}/reply           dashboard backup for the WhatsApp buttons: {"decision", "actorId"}

Internal actions (event["action"], invoked by Step Functions or waWebhookFn)
  apply_decision  the one place a CHO decision is recorded. Waiting referral: claim it, then
                  SendTaskSuccess, and RecordAdvice sends the reply. Escalated referral (token gone):
                  record it and send the reply to the ASHA straight away.
  record_advice   ReferralFlow RecordAdvice: send the CHO's reply to the ASHA, once.
  log_escalation  ReferralFlow EscalateToDoctor: the CHO arranges the doctor outside Kavach; we log it.

Privacy: never log bodies, names or phone numbers. Responses never include taskToken.
"""
import base64
import json
import os
import re
from datetime import datetime, timezone
from decimal import Decimal

import boto3
from boto3.dynamodb.conditions import Attr, Key
from botocore.exceptions import ClientError

FN = "referralsFn"

PENDING, ADVISED, ESCALATED = "PENDING_CHO", "ADVISED", "ESCALATED_SLA"
FOLLOW_UP_DUE, COMPLETED, NOT_COMPLETED = "FOLLOW_UP_DUE", "COMPLETED", "NOT_COMPLETED"
EMERGENCY_OPEN = "EMERGENCY_OPEN"  # emergencyFn's open emergencies, listed read-only on the block view
STATUSES = {PENDING, ADVISED, ESCALATED, FOLLOW_UP_DUE, COMPLETED, NOT_COMPLETED, EMERGENCY_OPEN}
DECISIONS = {"BRING", "HOME", "ESC"}
PATHWAY = {"BRING": "CENTRE_VISIT", "HOME": "HOME_CARE", "ESC": "DOCTOR_TELECONSULT"}
TRIAGE_ORDER = {"EMERGENCY": 0, "RED": 1, "YELLOW": 2, "GREEN": 3}
# Who may answer: only the CHO while the flow waits; the CHO or block officer once escalated.
MAY_ANSWER = {PENDING: {"CHO"}, ESCALATED: {"CHO", "BLOCK"}}
HIDDEN = {"taskToken", "waMessageIds"}  # a WhatsApp message id has the recipient's phone number inside
REFERRAL_ID = re.compile(r"^R-[A-Za-z0-9-]{1,80}$")
ASHA_LIST_MAX = 50

_ddb = boto3.resource("dynamodb")
_sfn = boto3.client("stepfunctions")
_lambda = boto3.client("lambda")


class Refused(Exception):
    def __init__(self, reason: str, status: int = 400, detail: str = ""):
        super().__init__(reason)
        self.reason, self.status, self.detail = reason, status, detail or reason


# ---------------------------------------------------------------- helpers

def _log(**fields):
    print(json.dumps({"fn": FN, **fields}))


def _table(env: str):
    return _ddb.Table(os.environ[env])


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _plain(o):
    if isinstance(o, Decimal):
        return int(o) if o == o.to_integral_value() else float(o)
    if isinstance(o, set):
        return sorted(o)
    raise TypeError(type(o).__name__)


def _resp(status: int, body: dict) -> dict:
    return {"statusCode": status, "headers": {"content-type": "application/json"},
            "body": json.dumps(body, default=_plain, ensure_ascii=False)}


def _body(event) -> dict:
    raw = event.get("body") or ""
    if event.get("isBase64Encoded"):
        raw = base64.b64decode(raw).decode("utf-8")
    try:
        data = json.loads(raw or "{}")
    except json.JSONDecodeError:
        raise Refused("bad_request", detail="body is not JSON") from None
    if not isinstance(data, dict):
        raise Refused("bad_request", detail="body must be a JSON object")
    return data


def _history(status: str, actor: str) -> dict:
    return {":h": [{"status": status, "at": _now(), "actorId": actor}], ":empty": []}


HISTORY_SET = "statusHistory = list_append(if_not_exists(statusHistory, :empty), :h)"


def _get(referral_id: str) -> dict:
    if not isinstance(referral_id, str) or not REFERRAL_ID.match(referral_id):
        raise Refused("bad_request", detail="referralId looks wrong")
    item = _table("REFERRALS_TABLE").get_item(Key={"referralId": referral_id}).get("Item")
    if not item:
        raise Refused("referral_not_found", status=404)
    return item


def _public(ref: dict, people: dict) -> dict:
    out = {k: v for k, v in ref.items() if k not in HIDDEN}
    p = people.get(ref.get("personId"), {})
    # The block view is behind the dashboard; it may show the first name and household code.
    out["person"] = {k: p.get(k) for k in ("firstName", "householdId", "ageGroup", "village", "villageName")}
    return out


def _people(ids) -> dict:
    ids = sorted({i for i in ids if i})
    found = {}
    for i in range(0, len(ids), 100):
        keys = [{"personId": pid} for pid in ids[i:i + 100]]
        req = {os.environ["PEOPLE_TABLE"]: {"Keys": keys}}
        while req:
            res = _ddb.batch_get_item(RequestItems=req)
            for p in res["Responses"].get(os.environ["PEOPLE_TABLE"], []):
                found[p["personId"]] = p
            req = res.get("UnprocessedKeys") or None
    return found


def _send(action: str, **payload) -> dict:
    """Invoke waSendFn synchronously. Never raises: the referral state is already saved."""
    try:
        res = _lambda.invoke(FunctionName=os.environ["WA_SEND_FN"],
                             Payload=json.dumps({"action": action, **payload}).encode())
        out = json.loads(res["Payload"].read() or b"{}")
        return out if isinstance(out, dict) else {"ok": False}
    except Exception as e:  # noqa: BLE001 - a failed send must not undo the decision
        _log(action=action, send="failed", kind=type(e).__name__)
        return {"ok": False, "reason": "invoke_failed"}


# ---------------------------------------------------------------- the decision

def apply_decision(referral_id: str, decision: str, actor_id: str, via: str, note: str | None = None) -> dict:
    if decision not in DECISIONS:
        raise Refused("bad_request", detail="decision must be BRING, HOME or ESC")
    ref = _get(referral_id)
    status = ref.get("status")
    if status not in MAY_ANSWER:
        raise Refused("already_answered", status=409)

    actor = _table("STAFF_TABLE").get_item(Key={"staffId": actor_id or "-"}).get("Item") or {}
    if actor.get("role") not in MAY_ANSWER[status]:
        raise Refused("not_allowed", status=403)
    if status == PENDING and ref.get("choId") and actor["role"] == "CHO" and actor_id != ref["choId"]:
        raise Refused("not_allowed", status=403)

    token = ref.get("taskToken")
    names = {"#s": "status"}
    values = {":adv": ADVISED, ":d": decision, ":p": PATHWAY[decision], ":n": _now(), ":via": via,
              ":a": actor_id, ":from": status, **_history(ADVISED, actor_id)}
    sets = ["#s = :adv", "choAction = :d", "pathway = :p", "choActionAt = :n", "choVia = :via",
            "choActorId = :a", HISTORY_SET]
    if note:
        sets.append("choNote = :note")
        values[":note"] = str(note)[:500]
    cond = "#s = :from"
    if token:
        cond += " AND taskToken = :t"
        values[":t"] = token
    try:  # claim it: one tap or one dashboard click wins
        _table("REFERRALS_TABLE").update_item(
            Key={"referralId": referral_id},
            UpdateExpression="SET " + ", ".join(sets) + " REMOVE taskToken",
            ConditionExpression=cond, ExpressionAttributeNames=names, ExpressionAttributeValues=values,
        )
    except ClientError as e:
        if e.response["Error"]["Code"] == "ConditionalCheckFailedException":
            raise Refused("already_answered", status=409) from None
        raise

    resumed = False
    if token:
        try:
            _sfn.send_task_success(taskToken=token, output=json.dumps({"decision": decision}))
            resumed = True  # RecordAdvice sends the reply to the ASHA
        except ClientError as e:
            if e.response["Error"]["Code"] not in ("TaskTimedOut", "TaskDoesNotExist", "InvalidToken"):
                raise
    if not resumed:
        # The flow already moved on (SLA passed): reply to the ASHA from here.
        send_reply_once(referral_id)
    return {"ok": True, "referralId": referral_id, "status": ADVISED, "decision": decision, "resumedFlow": resumed}


def send_reply_once(referral_id: str) -> dict:
    """The CHO's advice to the ASHA, at most once per referral, whoever calls first."""
    try:
        ref = _table("REFERRALS_TABLE").update_item(
            Key={"referralId": referral_id},
            UpdateExpression="SET replyQueuedAt = :n",
            ConditionExpression="attribute_exists(choAction) AND attribute_not_exists(replyQueuedAt)",
            ExpressionAttributeValues={":n": _now()},
            ReturnValues="ALL_NEW",
        )["Attributes"]
    except ClientError as e:
        if e.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return {"ok": True, "sent": False}
        raise
    out = _send("cho_reply", referralId=referral_id, decision=ref["choAction"])
    return {"ok": True, "sent": bool(out.get("ok"))}


# ---------------------------------------------------------------- Step Functions actions

def record_advice(event: dict) -> dict:
    """After a decision: send the reply. After an SLA timeout there is no decision yet: nothing to send."""
    referral_id = (event.get("execution") or {}).get("referralId") or event.get("referralId")
    out = send_reply_once(referral_id)
    _log(action="record_advice", sent=out["sent"])
    return out


def log_escalation(event: dict) -> dict:
    referral_id = event["referralId"]
    _table("REFERRALS_TABLE").update_item(
        Key={"referralId": referral_id},
        UpdateExpression="SET doctorEscalatedAt = :n",
        ExpressionAttributeValues={":n": _now()},
    )
    _log(action="log_escalation")
    return {"ok": True}


# ---------------------------------------------------------------- HTTP routes

def get_referrals(event) -> dict:
    q = event.get("queryStringParameters") or {}
    table = _table("REFERRALS_TABLE")
    if q.get("status"):
        status = q["status"]
        if status not in STATUSES:
            raise Refused("bad_request", detail="unknown status")
        items, kwargs = [], {"IndexName": "byStatus", "KeyConditionExpression": Key("status").eq(status)}
        while True:
            page = table.query(**kwargs)
            items += page.get("Items", [])
            if "LastEvaluatedKey" not in page:
                break
            kwargs["ExclusiveStartKey"] = page["LastEvaluatedKey"]
        items.sort(key=lambda r: (TRIAGE_ORDER.get(r.get("triage"), 9), r.get("createdAt", "")))
    elif q.get("asha"):
        # Referrals carry ashaId (visitsFn sets it). Few rows in the MVP: a scan is fine.
        items, kwargs = [], {"FilterExpression": Attr("ashaId").eq(q["asha"])}
        while True:
            page = table.scan(**kwargs)
            items += page.get("Items", [])
            if "LastEvaluatedKey" not in page:
                break
            kwargs["ExclusiveStartKey"] = page["LastEvaluatedKey"]
        items.sort(key=lambda r: r.get("createdAt", ""), reverse=True)
        items = items[:ASHA_LIST_MAX]
    else:
        raise Refused("bad_request", detail="status or asha is required")
    people = _people(r.get("personId") for r in items)
    _log(route="GET /referrals", by="status" if q.get("status") else "asha", count=len(items))
    return _resp(200, {"ok": True, "referrals": [_public(r, people) for r in items]})


def get_summary(event) -> dict:
    """What homes need, for the block view (PLAN-CHANGES rows 29 and 31). House codes only: the API
    has no login, so no names and no health details. The demo is one block, so every village counts.
    Row 31's other counts aren't built."""
    block = (event.get("queryStringParameters") or {}).get("block")
    if not block:
        raise Refused("bad_request", detail="block is required")
    table, people, kwargs = _table("PEOPLE_TABLE"), [], {}
    while True:
        page = table.scan(**kwargs)
        people += page.get("Items", [])
        if "LastEvaluatedKey" not in page:
            break
        kwargs["ExclusiveStartKey"] = page["LastEvaluatedKey"]
    homes: dict[tuple, dict] = {}
    for p in sorted(people, key=lambda p: p["personId"]):
        for need in p.get("supportNeeded") or []:
            if need.get("status") != "REQUESTED":
                continue
            h = homes.setdefault((p.get("village"), p.get("householdId")), {
                "householdId": p.get("householdId"), "village": p.get("village"), "villageName": p.get("villageName"),
                "kinds": [], "at": ""})
            if need["kind"] not in h["kinds"]:
                h["kinds"].append(need["kind"])
            h["at"] = max(h["at"], need.get("at", ""))
    requests = sorted(homes.values(), key=lambda h: h["at"], reverse=True)
    by_kind: dict[str, int] = {}
    for h in requests:
        for kind in h["kinds"]:
            by_kind[kind] = by_kind.get(kind, 0) + 1
    _log(route="GET /summary", homes=len(requests))
    return _resp(200, {"ok": True, "block": block,
                       "supportNeeded": {"homes": len(requests), "byKind": by_kind, "requests": requests}})


def post_reply(event) -> dict:
    referral_id = (event.get("pathParameters") or {}).get("id")
    data = _body(event)
    out = apply_decision(referral_id, data.get("decision"), data.get("actorId"), "dashboard", data.get("note"))
    _log(route="POST /referrals/{id}/reply", outcome="accepted", resumed=out["resumedFlow"])
    return _resp(200, out)


ROUTES = {"GET /referrals": get_referrals, "GET /summary": get_summary, "POST /referrals/{id}/reply": post_reply}
ACTIONS = {
    "record_advice": record_advice,
    "log_escalation": log_escalation,
    "apply_decision": lambda e: apply_decision(e.get("referralId"), e.get("decision"), e.get("actorId"),
                                               e.get("via", "whatsapp")),
}


# ---------------------------------------------------------------- entry

def handler(event, context):
    route = event.get("routeKey")
    if route is None:  # Step Functions or waWebhookFn
        action = event.get("action")
        fn = ACTIONS.get(action)
        if fn is None:
            _log(action=action, error="unknown_action")
            return {"ok": False, "reason": "unknown_action"}
        try:
            return fn(event)
        except Refused as e:
            _log(action=action, refused=e.reason)
            return {"ok": False, "reason": e.reason}
        # Anything else raises, so Step Functions shows the failure and can retry.

    fn = ROUTES.get(route)
    if fn is None:
        return _resp(404, {"ok": False, "reason": "not_found"})
    try:
        return fn(event)
    except Refused as e:
        _log(route=route, refused=e.reason)
        return _resp(e.status, {"ok": False, "reason": e.reason, "detail": e.detail})
    except Exception as e:  # noqa: BLE001 - never echo internals
        _log(route=route, error="internal", kind=type(e).__name__)
        return _resp(500, {"ok": False, "reason": "internal_error"})
