"""visitsFn: GET /people and POST /visits.

Owner: Member B. Contract: docs/SPEC.md §1, plus the POST /visits body proposed for the
D2 spec: commit (docs/PLAN-UPDATE.md §10, PLAN-CHANGES row 13).

POST /visits saves one visit, recomputes triage on the server from the person's stored
ageGroup and the shared rules file, and on RED or YELLOW creates a Referral and starts
ReferralFlow. A follow-up visit (referralId and careReceived) closes the earlier referral. The
winter-readiness check (readiness, supportNeeded) updates the home's details in the register.
Every write is idempotent on the client-made visitId, so the phone's
send-when-online queue can retry safely.

Privacy: never log request bodies, names or phone numbers. Logs carry route, outcome,
triage and flags only.
"""
import base64
import json
import os
import re
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import boto3
from boto3.dynamodb.conditions import Attr
from botocore.exceptions import ClientError

import triage as rules

FN = "visitsFn"
DEMO_MODE = os.environ.get("DEMO_MODE", "true").lower() != "false"

VISIT_ID = re.compile(r"^V-[A-Za-z0-9-]{6,64}$")
OUTCOMES = {"SEEN", "UNREACHABLE"}
ATTEMPT_NOTES = {"nobody_home", "refused", "other"}
METHODS = {"camera", "tap"}
QUALITIES = {"PASS", "REFUSED", "NOT_USED"}
VERIFICATIONS = {"UNVERIFIED", "CONFIRMED", "DISAGREED", "MANUAL"}
REFUSALS = {"phone_moving", "person_moving", "weak_signal"}
REFERRAL_ID = re.compile(r"^R-[A-Za-z0-9-]{1,80}$")
NOT_COMPLETED_REASONS = {"no_transport", "fog", "cost", "refused", "other"}  # as emergencyFn's
# The winter-readiness check: what she saw of the home (PLAN-CHANGES row 29). True: a yes or a no.
READINESS = {"shelter": {"pucca", "kutcha", "temporary"}, "warmBedding": True, "heating": {"none", "safe", "unsafe"},
             "outdoorExposure": True, "caregiver": True}
SUPPORT_KINDS = ("blanket", "warm_clothes", "safe_heating")
CLOSABLE = ("ADVISED", "FOLLOW_UP_DUE")  # answered by the CHO, in the order a referral passes them
MAX_BPM = 150

# ReferralFlow timers (SPEC §5 and the state machine's Comment): demo 60 s SLA, 120 s follow-up wait.
TIMERS = {
    True: {"RED": {"slaS": 60, "followUpWaitS": 120}, "YELLOW": {"slaS": 60, "followUpWaitS": 120}},
    False: {"RED": {"slaS": 7200, "followUpWaitS": 172800}, "YELLOW": {"slaS": 43200, "followUpWaitS": 172800}},
}

_ddb = boto3.resource("dynamodb")
_sfn = boto3.client("stepfunctions")


class BadRequest(Exception):
    def __init__(self, detail: str, status: int = 400, reason: str = "bad_request"):
        super().__init__(detail)
        self.detail, self.status, self.reason = detail, status, reason


# ---------------------------------------------------------------- helpers

def _table(env: str):
    return _ddb.Table(os.environ[env])


def _plain(o):
    if isinstance(o, Decimal):
        return int(o) if o == o.to_integral_value() else float(o)
    raise TypeError(type(o).__name__)


def _resp(status: int, body: dict) -> dict:
    return {
        "statusCode": status,
        "headers": {"content-type": "application/json"},
        "body": json.dumps(body, default=_plain, ensure_ascii=False),
    }


def _to_ddb(value):
    """Floats to Decimal, as DynamoDB needs."""
    return json.loads(json.dumps(value), parse_float=Decimal)


def _from_ddb(value):
    return json.loads(json.dumps(value, default=_plain))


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


def _iso(value, field: str) -> str:
    """An ISO-8601 time with an offset, returned in UTC. Stored times are all UTC, so they
    compare correctly as strings (a +05:30 time and a +00:00 time don't)."""
    if not isinstance(value, str):
        raise BadRequest(f"{field} must be an ISO-8601 time")
    try:
        t = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        raise BadRequest(f"{field} must be an ISO-8601 time") from None
    if t.tzinfo is None:
        raise BadRequest(f"{field} needs a time-zone offset, e.g. +05:30")
    return t.astimezone(timezone.utc).isoformat(timespec="seconds")


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _log(**fields):
    print(json.dumps({"fn": FN, **fields}))


def _is_num(v) -> bool:
    return isinstance(v, (int, float)) and not isinstance(v, bool)


# ---------------------------------------------------------------- GET /people

# What the app's screens show. The API has no login yet (D1), so anyone can read this route: health
# conditions, who lives alone, home risks and the home's location stay on the server.
PERSON_FIELDS = ("personId", "householdId", "village", "villageName", "firstName", "ageGroup")


def get_people(event) -> dict:
    village = (event.get("queryStringParameters") or {}).get("village")
    if not village:
        raise BadRequest("village is required")
    table = _table("PEOPLE_TABLE")
    items, kwargs = [], {"FilterExpression": Attr("village").eq(village)}
    while True:
        page = table.scan(**kwargs)
        items += page.get("Items", [])
        if "LastEvaluatedKey" not in page:
            break
        kwargs["ExclusiveStartKey"] = page["LastEvaluatedKey"]
    items.sort(key=lambda p: (p.get("householdId", ""), p["personId"]))
    _log(route="GET /people", count=len(items))
    people = [{f: p[f] for f in PERSON_FIELDS if f in p} for p in items]
    return _resp(200, {"ok": True, "village": village, "people": people})


# ---------------------------------------------------------------- POST /visits

def validate_measurement(m) -> dict | None:
    """Checks A's CaptureOutcome (frontend/src/asha/capture/outcome.ts) and keeps its fields."""
    if m is None:
        return None
    if not isinstance(m, dict):
        raise BadRequest("measurement must be an object or null")
    if m.get("method") not in METHODS:
        raise BadRequest("measurement.method must be camera or tap")
    if not _is_num(m.get("breathsPerMin")) or not 0 < m["breathsPerMin"] <= MAX_BPM:
        raise BadRequest(f"measurement.breathsPerMin must be a number from 1 to {MAX_BPM}")
    if m.get("manualBpm") is not None and (not _is_num(m["manualBpm"]) or not 0 < m["manualBpm"] <= MAX_BPM):
        raise BadRequest(f"measurement.manualBpm must be a number from 1 to {MAX_BPM}")
    if m.get("quality") not in QUALITIES:
        raise BadRequest("measurement.quality must be PASS, REFUSED or NOT_USED")
    if m.get("verification") not in VERIFICATIONS:
        raise BadRequest("measurement.verification must be UNVERIFIED, CONFIRMED, DISAGREED or MANUAL")
    refusals = m.get("refusals", [])
    if not isinstance(refusals, list) or any(r not in REFUSALS for r in refusals):
        raise BadRequest("measurement.refusals must list refusal reasons")
    if m["method"] == "camera" and not m.get("consentAt"):
        raise BadRequest("a camera count needs consentAt")
    if m.get("consentAt") is not None:
        _iso(m["consentAt"], "measurement.consentAt")
    conf = m.get("confidence")
    if conf is not None and (not _is_num(conf) or not 0 <= conf <= 1):
        raise BadRequest("measurement.confidence must be between 0 and 1")
    keep = ("method", "breathsPerMin", "manualBpm", "confidence", "estimates", "consentAt",
            "quality", "verification", "algoVersion")
    out = {k: m[k] for k in keep if m.get(k) is not None}
    out["refusals"] = refusals
    return out


def validate_follow_up(data: dict) -> dict:
    """A follow-up visit names the referral and says whether the advised care happened, or why not."""
    if data.get("referralId") is None:
        return {}
    if not isinstance(data["referralId"], str) or not REFERRAL_ID.match(data["referralId"]):
        raise BadRequest("referralId looks wrong")
    if not isinstance(data.get("careReceived"), bool):
        raise BadRequest("a follow-up visit needs careReceived, true or false")
    out = {"referralId": data["referralId"], "careReceived": data["careReceived"]}
    if not data["careReceived"]:
        if data.get("notCompletedReason") not in NOT_COMPLETED_REASONS:
            raise BadRequest("notCompletedReason must be one of " + ", ".join(sorted(NOT_COMPLETED_REASONS)))
        out["notCompletedReason"] = data["notCompletedReason"]
    return out


def validate_home_check(data: dict) -> dict:
    """The home's winter readiness and what it needs. Both optional, and so is each detail."""
    out = {}
    readiness = data.get("readiness")
    if readiness is not None:
        if not isinstance(readiness, dict):
            raise BadRequest("readiness must be an object")
        for field, value in readiness.items():
            allowed = READINESS.get(field) if isinstance(field, str) else None
            if allowed is None:
                raise BadRequest("readiness can hold " + ", ".join(READINESS))
            if allowed is True and not isinstance(value, bool):
                raise BadRequest(f"readiness.{field} must be true or false")
            if allowed is not True and (not isinstance(value, str) or value not in allowed):
                raise BadRequest(f"readiness.{field} must be one of " + ", ".join(sorted(allowed)))
        if readiness:
            out["readiness"] = dict(readiness)
    needs = data.get("supportNeeded")
    if needs is not None:
        if not isinstance(needs, list) or not all(isinstance(n, dict) and n.get("kind") in SUPPORT_KINDS for n in needs):
            raise BadRequest("supportNeeded must be a list of {kind}: " + ", ".join(SUPPORT_KINDS))
        kinds = list(dict.fromkeys(n["kind"] for n in needs))
        if kinds:
            out["supportNeeded"] = kinds
    return out


def validate_visit(data: dict) -> dict:
    visit_id = data.get("visitId")
    if not isinstance(visit_id, str) or not VISIT_ID.match(visit_id):
        raise BadRequest("visitId must be V- followed by 6 to 64 letters, digits or dashes, made on the phone")
    for f in ("personId", "ashaId"):
        if not isinstance(data.get(f), str) or not data[f]:
            raise BadRequest(f"{f} is required")
    outcome = data.get("outcome", "SEEN")
    if outcome not in OUTCOMES:
        raise BadRequest("outcome must be SEEN or UNREACHABLE")
    visit = {
        "visitId": visit_id,
        "personId": data["personId"],
        "ashaId": data["ashaId"],
        "ts": _iso(data.get("ts"), "ts"),
        "outcome": outcome,
    }
    if outcome == "UNREACHABLE":
        if data.get("attemptNote") not in ATTEMPT_NOTES:
            raise BadRequest("attemptNote must be nobody_home, refused or other")
        visit["attemptNote"] = data["attemptNote"]
        visit["caregiverAsked"] = bool(data.get("caregiverAsked", False))
        return visit
    signs = data.get("dangerSigns", [])
    if not isinstance(signs, list) or not all(isinstance(s, str) for s in signs):
        raise BadRequest("dangerSigns must be a list of sign ids")
    visit["dangerSigns"] = list(dict.fromkeys(signs))
    visit.update(validate_follow_up(data))
    visit.update(validate_home_check(data))
    m = validate_measurement(data.get("measurement"))
    if m:
        visit.update(m)
    return visit


def hand_count_needed(visit: dict) -> bool:
    """v2 §6: a camera count is never the only evidence for a referral. True when an unconfirmed
    camera count, with no sign ticked, is all that raises this visit to RED or YELLOW. The visit is
    still saved (nothing is lost); it just starts no referral until a hand count confirms it."""
    return (visit.get("method") == "camera"
            and visit.get("verification") == "UNVERIFIED"
            and visit.get("manualBpm") is None
            and not visit.get("dangerSigns")
            and visit.get("triage") in ("RED", "YELLOW"))


def _ensure_referral(visit: dict, person: dict) -> str:
    """Creates the Referral and starts ReferralFlow. Safe to repeat for the same visit."""
    referral_id = "R-" + visit["visitId"][2:]
    tri = visit["triage"]
    timers = TIMERS[DEMO_MODE][tri]
    created = visit["receivedAt"]
    sla_due = (datetime.fromisoformat(created) + timedelta(seconds=timers["slaS"])).isoformat(timespec="seconds")
    item = {
        "referralId": referral_id,
        "kind": "CASE",
        "visitId": visit["visitId"],
        "personId": visit["personId"],
        "householdId": person.get("householdId"),
        "village": person.get("village"),
        "ashaId": visit["ashaId"],
        "triage": tri,
        "status": "PENDING_CHO",
        "statusHistory": [{"status": "PENDING_CHO", "at": created, "actorId": visit["ashaId"]}],
        "createdAt": created,
        "slaDueAt": sla_due,
    }
    for f in ("countForTriage", "breathsPerMin", "manualBpm", "method", "verification"):
        if visit.get(f) is not None:
            item[f] = visit[f]
    try:
        _table("REFERRALS_TABLE").put_item(
            Item=_to_ddb({k: v for k, v in item.items() if v is not None}),
            ConditionExpression="attribute_not_exists(referralId)",
        )
    except ClientError as e:
        if e.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise
    try:
        # Execution name = visitId (PLAN-UPDATE §10), so a retry can't start a second flow.
        _sfn.start_execution(
            stateMachineArn=os.environ["REFERRAL_FLOW_ARN"],
            name=visit["visitId"],
            input=json.dumps({"referralId": referral_id, "triage": tri, "timers": timers}),
        )
    except ClientError as e:
        if e.response["Error"]["Code"] != "ExecutionAlreadyExists":
            raise
    return referral_id


def _close_referral(visit: dict) -> dict | None:
    """Closes the referral a follow-up visit answers: COMPLETED, or NOT_COMPLETED with the reason.
    Only this does (PLAN-CHANGES row 30), and only once the CHO has answered. If it can't close, the
    visit is still saved and this returns None. Safe to repeat for the same visit."""
    if "careReceived" not in visit:
        return None
    referral_id = visit["referralId"]
    status = "COMPLETED" if visit["careReceived"] else "NOT_COMPLETED"
    closed = {"referralId": referral_id, "status": status}
    sets = ("SET #s = :s, careReceived = :c, closedAt = :n, closedByVisitId = :v, "
            "statusHistory = list_append(if_not_exists(statusHistory, :empty), :h)")
    values = {":s": status, ":c": visit["careReceived"], ":n": visit["receivedAt"], ":v": visit["visitId"],
              ":p": visit["personId"], ":empty": [],
              ":h": [{"status": status, "at": visit["receivedAt"], "actorId": visit["ashaId"]}]}
    if not visit["careReceived"]:
        sets += ", notCompletedReason = :why"
        values[":why"] = visit["notCompletedReason"]
    table = _table("REFERRALS_TABLE")
    for now_at in CLOSABLE:
        try:
            table.update_item(
                Key={"referralId": referral_id}, UpdateExpression=sets,
                ConditionExpression="#s = :from AND personId = :p",
                ExpressionAttributeNames={"#s": "status"}, ExpressionAttributeValues={**values, ":from": now_at})
            return closed
        except ClientError as e:
            if e.response["Error"]["Code"] != "ConditionalCheckFailedException":
                raise
    ref = table.get_item(Key={"referralId": referral_id}).get("Item") or {}
    if ref.get("closedByVisitId") == visit["visitId"]:  # a queue retry of the visit that closed it
        return closed
    _log(route="POST /visits", warning="referral_not_closed", status=ref.get("status"))
    return None


def _update_person(visit: dict) -> None:
    """Latest SEEN visit wins; an older visit synced late doesn't overwrite a newer one."""
    try:
        _table("PEOPLE_TABLE").update_item(
            Key={"personId": visit["personId"]},
            UpdateExpression="SET lastVisitAt = :t, lastTriage = :tri",
            ConditionExpression="attribute_not_exists(lastVisitAt) OR lastVisitAt <= :t",
            ExpressionAttributeValues={":t": visit["ts"], ":tri": visit["triage"]},
        )
    except ClientError as e:
        if e.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise


def _record_home(visit: dict, person: dict) -> None:
    """The home check goes to everyone in the home, because tonight's list scores each of them by it.
    What she didn't answer keeps its old value, and an older visit sent late changes nothing. A need
    is requested once per home. Safe to repeat for the same visit."""
    readiness, kinds = visit.get("readiness"), visit.get("supportNeeded")
    if not readiness and not kinds:
        return
    table = _table("PEOPLE_TABLE")
    home, kwargs = [], {"FilterExpression": Attr("householdId").eq(person.get("householdId"))}
    while True:
        page = table.scan(**kwargs)
        home += page.get("Items", [])
        if "LastEvaluatedKey" not in page:
            break
        kwargs["ExclusiveStartKey"] = page["LastEvaluatedKey"]
    home = [p for p in home if p.get("village") == person.get("village")]
    for p in home if readiness else []:
        old = p.get("homeRisk") or {}
        if old.get("recordedAt", "") <= visit["ts"]:  # both UTC
            table.update_item(Key={"personId": p["personId"]}, UpdateExpression="SET homeRisk = :h",
                              ExpressionAttributeValues={":h": {**old, **readiness, "recordedAt": visit["ts"]}})
    asked = {s.get("kind") for p in home for s in p.get("supportNeeded") or [] if s.get("status") == "REQUESTED"}
    new = [{"kind": k, "status": "REQUESTED", "at": visit["ts"]} for k in kinds or [] if k not in asked]
    if new:
        table.update_item(Key={"personId": visit["personId"]},
                          UpdateExpression="SET supportNeeded = list_append(if_not_exists(supportNeeded, :empty), :new)",
                          ExpressionAttributeValues={":new": new, ":empty": []})


def _result(visit: dict, referral_id: str | None, closed: dict | None, duplicate: bool) -> dict:
    tri = visit.get("triage")
    return {
        "ok": True,
        "visitId": visit["visitId"],
        "outcome": visit["outcome"],
        "triage": tri,
        "reasons": visit.get("triageReasons", []),
        "countForTriage": visit.get("countForTriage"),
        "referralId": referral_id,
        # The earlier referral this follow-up visit closed.
        "closedReferral": closed,
        # EMERGENCY goes through POST /emergency: the app opens emergency mode straight away.
        "openEmergency": tri == "EMERGENCY",
        # The app asks for a 60 s hand count and saves a new visit with it.
        "handCountNeeded": visit.get("referralHeld") == "hand_count_needed",
        "rulesVersion": rules.RULES["version"],
        "duplicate": duplicate,
    }


def post_visit(event) -> dict:
    data = _body(event)
    visit = validate_visit(data)

    person = _table("PEOPLE_TABLE").get_item(Key={"personId": visit["personId"]}).get("Item")
    if not person:
        raise BadRequest("person not found", status=404, reason="person_not_found")

    if visit["outcome"] == "SEEN":
        counts = [visit[f] for f in ("breathsPerMin", "manualBpm") if f in visit]
        try:
            count, tri, reasons = rules.triage_counts(person["ageGroup"], counts, visit["dangerSigns"])
        except rules.TriageError:
            # The person's stored ageGroup is unknown: server data, so a real bug.
            _log(route="POST /visits", error="unknown_age_group")
            raise BadRequest("the person's age group is not in the rules", status=500, reason="bad_person_data") from None
        unexpected = rules.unexpected_signs(person["ageGroup"], visit["dangerSigns"])
        if unexpected:
            # Counted as danger signs anyway (at least RED). Sign ids only, no PII.
            _log(route="POST /visits", warning="sign_band_mismatch", signs=unexpected)
        visit.update(triage=tri, triageReasons=reasons, countForTriage=count,
                     rulesVersion=rules.RULES["version"])
        if hand_count_needed(visit):
            visit["referralHeld"] = "hand_count_needed"
        client_tri = data.get("clientTriage")
        if client_tri and client_tri != tri:
            _log(route="POST /visits", warning="client_triage_differs", client=client_tri, server=tri)
    visit["receivedAt"] = _now()

    visits = _table("VISITS_TABLE")
    duplicate = False
    try:
        visits.put_item(Item=_to_ddb(visit), ConditionExpression="attribute_not_exists(visitId)")
    except ClientError as e:
        if e.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise
        duplicate = True
        stored = _from_ddb(visits.get_item(Key={"visitId": visit["visitId"]})["Item"])
        if stored["personId"] != visit["personId"]:
            raise BadRequest("visitId already used for another person", status=409, reason="conflict") from None
        visit = stored

    starts_referral = visit.get("triage") in ("RED", "YELLOW") and not visit.get("referralHeld")
    referral_id = _ensure_referral(visit, person) if starts_referral else None
    closed = _close_referral(visit)
    if visit["outcome"] == "SEEN":
        _update_person(visit)
        _record_home(visit, person)

    _log(route="POST /visits", outcome=visit["outcome"], triage=visit.get("triage"),
         referral=bool(referral_id), closed=(closed or {}).get("status"), duplicate=duplicate,
         homeCheck="readiness" in visit, supportAsked="supportNeeded" in visit)
    return _resp(200 if duplicate else 201, _result(visit, referral_id, closed, duplicate))


# ---------------------------------------------------------------- entry

ROUTES = {"GET /people": get_people, "POST /visits": post_visit}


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
    except Exception as e:  # never echo internals or the body
        _log(route=route, error="internal", kind=type(e).__name__)
        return _resp(500, {"ok": False, "reason": "internal_error"})
