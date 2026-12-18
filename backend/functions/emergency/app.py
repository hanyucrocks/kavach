"""emergencyFn: POST /emergency, POST /emergency/{id}/called, POST /emergency/{id}/hospital.

Owner: Member B. Plan v2 §9; SPEC §1; PLAN-CHANGES row 37 (proposed).

The phone opens emergency mode at once and offline; the call comes first. When the ASHA taps a
dial button, the phone stamps the time and queues POST /emergency. This function then:
  - keeps one open emergency per person: a second start reuses it, so the CHO is alerted once;
  - saves it in Referrals (kind EMERGENCY, status EMERGENCY_OPEN);
  - sends kavach_emergency to the CHO and block officer once, through waSendFn;
  - starts EmergencyFlow, which asks "Reached hospital?" after 2 h (demo: 2 min) and reminds the
    CHO and block officer if nobody has answered.
POST /emergency/{id}/called records a later call (say 112 after 108) without a second alert.
POST /emergency/{id}/hospital records the answer: COMPLETED, or NOT_COMPLETED with a reason.

Privacy: never log bodies, names, phone numbers or locations. The dummy demo number never
reaches this function: the phone sends only which line was meant ("108").
"""
import base64
import json
import os
import re
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

import boto3
from boto3.dynamodb.conditions import Attr, Key
from botocore.exceptions import ClientError

FN = "emergencyFn"
DEMO_MODE = os.environ.get("DEMO_MODE", "true").lower() != "false"
CHECK_AFTER_S = 120 if DEMO_MODE else 7200

OPEN, COMPLETED, NOT_COMPLETED = "EMERGENCY_OPEN", "COMPLETED", "NOT_COMPLETED"
NOT_COMPLETED_REASONS = {"no_transport", "fog", "cost", "refused", "other"}
EMERGENCY_ID = re.compile(r"^R-[A-Za-z0-9-]{6,80}$")
HELPLINES = json.loads((Path(__file__).parent / "helplines.json").read_text(encoding="utf-8"))
LINES = {entry["line"] for entry in HELPLINES["lines"]} | {
    n for o in HELPLINES["stateOverrides"].values() for n in o.values()}

_ddb = boto3.resource("dynamodb")
_sfn = boto3.client("stepfunctions")
_lambda = boto3.client("lambda")


class BadRequest(Exception):
    def __init__(self, detail: str, status: int = 400, reason: str = "bad_request"):
        super().__init__(detail)
        self.detail, self.status, self.reason = detail, status, reason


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
    raise TypeError(type(o).__name__)


def _resp(status: int, body: dict) -> dict:
    return {"statusCode": status, "headers": {"content-type": "application/json"},
            "body": json.dumps(body, default=_plain, ensure_ascii=False)}


def _to_ddb(value):
    return json.loads(json.dumps(value), parse_float=Decimal)


def _body(event) -> dict:
    raw = event.get("body") or ""
    if event.get("isBase64Encoded"):
        raw = base64.b64decode(raw).decode("utf-8")
    try:
        data = json.loads(raw or "{}")
    except json.JSONDecodeError:
        raise BadRequest("body is not JSON") from None
    if not isinstance(data, dict):
        raise BadRequest("body must be a JSON object")
    return data


def _utc(value, field: str) -> str:
    """ISO-8601 with an offset, returned in UTC (as visitsFn does)."""
    if not isinstance(value, str):
        raise BadRequest(f"{field} must be an ISO-8601 time")
    try:
        t = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        raise BadRequest(f"{field} must be an ISO-8601 time") from None
    if t.tzinfo is None:
        raise BadRequest(f"{field} needs a time-zone offset, e.g. +05:30")
    return t.astimezone(timezone.utc).isoformat(timespec="seconds")


def _line(value) -> str:
    if value not in LINES:
        raise BadRequest("line must be one of " + ", ".join(sorted(LINES)))
    return value


def _location(value) -> dict | None:
    if value is None:
        return None
    try:
        lat, lon = float(value["lat"]), float(value["lon"])
    except (TypeError, KeyError, ValueError):
        raise BadRequest("location must be {lat, lon}") from None
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        raise BadRequest("location is out of range")
    return {"lat": round(lat, 5), "lon": round(lon, 5)}


def helplines_for(state: str | None) -> list[dict]:
    """The state's numbers, in the plan's order: 108, 102 (104 in Rajasthan), 112."""
    override = HELPLINES["stateOverrides"].get(state or "", {})
    return [{**{k: v for k, v in e.items() if k != "source"}, "line": override.get(e["line"], e["line"])}
            for e in HELPLINES["lines"]]


def _history(status: str, actor: str) -> list[dict]:
    return [{"status": status, "at": _now(), "actorId": actor}]


def _open_for(person_id: str) -> dict | None:
    """The person's open emergency, if any (one per person, plan v2 §9)."""
    kwargs = {"IndexName": "byStatus", "KeyConditionExpression": Key("status").eq(OPEN),
              "FilterExpression": Attr("personId").eq(person_id)}
    table = _table("REFERRALS_TABLE")
    while True:
        page = table.query(**kwargs)
        if page.get("Items"):
            return page["Items"][0]
        if "LastEvaluatedKey" not in page:
            return None
        kwargs["ExclusiveStartKey"] = page["LastEvaluatedKey"]


def _append_call(emergency_id: str, line: str, at: str) -> None:
    """Adds a call; a queue retry of the same call (same line and time) is not added twice."""
    table = _table("REFERRALS_TABLE")
    calls = (table.get_item(Key={"referralId": emergency_id}).get("Item") or {}).get("calls", [])
    if {"line": line, "at": at} in [{"line": c.get("line"), "at": c.get("at")} for c in calls]:
        return
    table.update_item(
        Key={"referralId": emergency_id},
        UpdateExpression="SET calls = list_append(if_not_exists(calls, :empty), :c), "
                         "ambulanceCalledAt = if_not_exists(ambulanceCalledAt, :at)",
        ExpressionAttributeValues={":c": [{"line": line, "at": at}], ":empty": [], ":at": at},
    )


# A claim older than this is from a request that died mid-send: the next request may take it over.
STALE_CLAIM_S = 60


def _alert(emergency_id: str) -> bool:
    """kavach_emergency to the CHO and block officer: sent once, and retried until it is.

    Every request about this emergency (a queue retry, a reused start, a later call) calls this.
    If the alert went out already (alertSentAt, written by waSendFn), nothing is sent again. If the
    last try failed (no token, template not approved, nobody to send to), the claim is removed so
    this request tries again. Returns whether the CHO or the officer has the alert.
    """
    table = _table("REFERRALS_TABLE")
    key = {"referralId": emergency_id}
    if (table.get_item(Key=key).get("Item") or {}).get("alertSentAt"):
        return True
    claim = _now()
    stale = (datetime.now(timezone.utc) - timedelta(seconds=STALE_CLAIM_S)).isoformat(timespec="seconds")
    try:
        table.update_item(
            Key=key,
            UpdateExpression="SET alertQueuedAt = :n",
            ConditionExpression="attribute_not_exists(alertQueuedAt) OR alertQueuedAt <= :stale",
            ExpressionAttributeValues={":n": claim, ":stale": stale},
        )
    except ClientError as e:
        if e.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise
        # Another request is sending it right now: report what is known.
        return bool((table.get_item(Key=key).get("Item") or {}).get("alertSentAt"))

    sent, why = False, "error"
    try:
        res = _lambda.invoke(FunctionName=os.environ["WA_SEND_FN"],
                             Payload=json.dumps({"action": "emergency", "referralId": emergency_id}).encode())
        out = json.loads(res["Payload"].read() or b"{}")
        sent, why = bool(out.get("ok")), out.get("reason", "error")
    except Exception as e:  # noqa: BLE001 - the emergency is saved; the block view still shows it
        why = type(e).__name__
    if not sent:
        _log(action="alert", send="failed", reason=why)
        try:  # free the claim, so the next request about this emergency tries again
            table.update_item(Key=key, UpdateExpression="REMOVE alertQueuedAt",
                              ConditionExpression="alertQueuedAt = :n", ExpressionAttributeValues={":n": claim})
        except ClientError as e:
            if e.response["Error"]["Code"] != "ConditionalCheckFailedException":
                raise
        # A send can succeed for one recipient and still raise for the other.
        sent = bool((table.get_item(Key=key).get("Item") or {}).get("alertSentAt"))
    return sent


def _start_check(emergency_id: str) -> None:
    try:
        _sfn.start_execution(
            stateMachineArn=os.environ["EMERGENCY_FLOW_ARN"],
            name=emergency_id,  # one check per emergency, however often the phone retries
            input=json.dumps({"referralId": emergency_id, "checkAfterS": CHECK_AFTER_S}),
        )
    except ClientError as e:
        if e.response["Error"]["Code"] != "ExecutionAlreadyExists":
            raise


# ---------------------------------------------------------------- routes

def post_emergency(event) -> dict:
    data = _body(event)
    emergency_id = data.get("emergencyId")
    if not isinstance(emergency_id, str) or not EMERGENCY_ID.match(emergency_id):
        raise BadRequest("emergencyId must be R- followed by 6 to 80 letters, digits or dashes, made on the phone")
    for f in ("personId", "ashaId"):
        if not isinstance(data.get(f), str) or not data[f]:
            raise BadRequest(f"{f} is required")
    signs = data.get("signs", [])
    if not isinstance(signs, list) or not all(isinstance(s, str) for s in signs):
        raise BadRequest("signs must be a list of sign ids")
    line, called_at = _line(data.get("line")), _utc(data.get("calledAt"), "calledAt")
    location = _location(data.get("location"))

    table = _table("REFERRALS_TABLE")
    stored = table.get_item(Key={"referralId": emergency_id}).get("Item")
    if stored:  # the phone's queue retried, or the ASHA tapped "send the alert again"
        alert_sent = _alert(emergency_id)
        _start_check(emergency_id)  # in case the first request died before starting it
        _log(route="POST /emergency", outcome="duplicate", alert=alert_sent)
        return _resp(200, {**_result(stored, reused=False, duplicate=True), "alertSent": alert_sent})

    person = _table("PEOPLE_TABLE").get_item(Key={"personId": data["personId"]}).get("Item")
    if not person:
        raise BadRequest("person not found", status=404, reason="person_not_found")

    existing = _open_for(data["personId"])
    if existing:  # one open emergency per person: record the call, alert nobody twice
        _append_call(existing["referralId"], line, called_at)
        alert_sent = _alert(existing["referralId"])
        _log(route="POST /emergency", outcome="reused", alert=alert_sent)
        return _resp(200, {**_result(existing, reused=True), "alertSent": alert_sent})

    item = {
        "referralId": emergency_id, "kind": "EMERGENCY", "status": OPEN,
        "personId": data["personId"], "householdId": person.get("householdId"), "village": person.get("village"),
        "ashaId": data["ashaId"], "triage": "EMERGENCY", "signs": list(dict.fromkeys(signs)),
        "calls": [{"line": line, "at": called_at}], "ambulanceCalledAt": called_at,
        "createdAt": _now(), "statusHistory": _history(OPEN, data["ashaId"]),
    }
    if location:
        item["location"] = location
    try:
        table.put_item(Item=_to_ddb({k: v for k, v in item.items() if v is not None}),
                       ConditionExpression="attribute_not_exists(referralId)")
    except ClientError as e:
        if e.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise

    alert_sent = _alert(emergency_id)
    _start_check(emergency_id)
    staff = _table("STAFF_TABLE").get_item(Key={"staffId": data["ashaId"]}).get("Item") or {}
    _log(route="POST /emergency", outcome="opened", alert=alert_sent)
    return _resp(201, {**_result(item, reused=False), "alertSent": alert_sent,
                       "helplines": helplines_for(staff.get("state"))})


def post_called(event) -> dict:
    emergency_id = (event.get("pathParameters") or {}).get("id")
    data = _body(event)
    em = _get(emergency_id)
    _append_call(em["referralId"], _line(data.get("line")), _utc(data.get("calledAt"), "calledAt"))
    alert_sent = _alert(em["referralId"])  # a failed first alert is tried again with each call
    _log(route="POST /emergency/{id}/called", outcome="recorded", alert=alert_sent)
    return _resp(200, {"ok": True, "emergencyId": em["referralId"], "alertSent": alert_sent})


def post_hospital(event) -> dict:
    emergency_id = (event.get("pathParameters") or {}).get("id")
    data = _body(event)
    reached = data.get("reached")
    if not isinstance(reached, bool):
        raise BadRequest("reached must be true or false")
    reason = data.get("reason")
    if not reached and reason not in NOT_COMPLETED_REASONS:
        raise BadRequest("reason must be one of " + ", ".join(sorted(NOT_COMPLETED_REASONS)))
    actor = data.get("actorId") or "unknown"
    em = _get(emergency_id)
    status = COMPLETED if reached else NOT_COMPLETED

    if em.get("status") != OPEN:  # answered already: same answer is fine (a queue retry)
        if em.get("reachedHospital") == reached:
            return _resp(200, {"ok": True, "emergencyId": em["referralId"], "status": em["status"], "duplicate": True})
        raise BadRequest("already answered", status=409, reason="already_answered")

    sets = "SET #s = :s, reachedHospital = :r, hospitalAnsweredAt = :n, " \
           "statusHistory = list_append(if_not_exists(statusHistory, :empty), :h)"
    values = {":s": status, ":r": reached, ":n": _now(), ":open": OPEN, ":empty": [], ":h": _history(status, actor)}
    if not reached:
        sets += ", notCompletedReason = :why"
        values[":why"] = reason
    try:
        _table("REFERRALS_TABLE").update_item(
            Key={"referralId": em["referralId"]}, UpdateExpression=sets, ConditionExpression="#s = :open",
            ExpressionAttributeNames={"#s": "status"}, ExpressionAttributeValues=values,
        )
    except ClientError as e:
        if e.response["Error"]["Code"] == "ConditionalCheckFailedException":
            raise BadRequest("already answered", status=409, reason="already_answered") from None
        raise
    _log(route="POST /emergency/{id}/hospital", outcome=status)
    return _resp(200, {"ok": True, "emergencyId": em["referralId"], "status": status})


def _get(emergency_id) -> dict:
    if not isinstance(emergency_id, str) or not EMERGENCY_ID.match(emergency_id):
        raise BadRequest("emergency id looks wrong")
    em = _table("REFERRALS_TABLE").get_item(Key={"referralId": emergency_id}).get("Item")
    if not em or em.get("kind") != "EMERGENCY":
        raise BadRequest("emergency not found", status=404, reason="not_found")
    return em


def _result(em: dict, reused: bool, duplicate: bool = False) -> dict:
    return {"ok": True, "emergencyId": em["referralId"], "status": em.get("status"), "reused": reused,
            "duplicate": duplicate, "checkAfterS": CHECK_AFTER_S}


# ---------------------------------------------------------------- entry

ROUTES = {
    "POST /emergency": post_emergency,
    "POST /emergency/{id}/called": post_called,
    "POST /emergency/{id}/hospital": post_hospital,
}


def handler(event, context):
    route = event.get("routeKey")
    fn = ROUTES.get(route)
    if fn is None:
        _log(route=route, error="no_route")
        return _resp(404, {"ok": False, "reason": "not_found"})
    try:
        return fn(event)
    except BadRequest as e:
        _log(route=route, error=e.reason)
        return _resp(e.status, {"ok": False, "reason": e.reason, "detail": e.detail})
    except Exception as e:  # noqa: BLE001 - never echo internals or the body
        _log(route=route, error="internal", kind=type(e).__name__)
        return _resp(500, {"ok": False, "reason": "internal_error"})
