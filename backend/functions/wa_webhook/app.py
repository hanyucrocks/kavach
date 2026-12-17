"""waWebhookFn: GET and POST /whatsapp/webhook.

Owner: Member B. Contract: docs/SPEC.md §4.3 and §4.4.

GET   Meta's verify handshake: hub.mode=subscribe and hub.verify_token match -> echo hub.challenge.
POST  Check X-Hub-Signature-256 against the app secret. Then, for each incoming message:
        - skip message ids already in WaEvents (Meta retries);
        - a button tap, as `button.payload` (template quick reply) or
          `interactive.button_reply.id` (free-form reply button), shaped {referralId}:{BRING|HOME|ESC};
        - find which staff member sent it, by WhatsApp number;
        - hand {referralId, decision, actorId} to referralsFn apply_decision, which checks the sender
          may answer, claims the referral once and calls SendTaskSuccess (same path as the dashboard).
      A signed POST gets 200 even if a message is refused (not the CHO, already answered), so Meta
      doesn't retry those forever. If handling failed (referralsFn error), the id is forgotten and
      the answer is 500, so Meta retries and the CHO's tap isn't lost.

Privacy: never log bodies, phone numbers or message text. Logs carry outcome and counts only.
"""
import base64
import hashlib
import hmac
import json
import os
import re
import time
from datetime import datetime, timezone

import boto3
from botocore.exceptions import ClientError

FN = "waWebhookFn"
TAP = re.compile(r"^(R-[A-Za-z0-9-]{1,80}):(BRING|HOME|ESC)$")
DEDUP_TTL_S = 7 * 24 * 3600

_ddb = boto3.resource("dynamodb")
_ssm = boto3.client("ssm")
_lambda = boto3.client("lambda")
_secrets: dict | None = None


def _log(**fields):
    print(json.dumps({"fn": FN, **fields}))


def _table(env: str):
    return _ddb.Table(os.environ[env])


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _resp(status: int, body: str = "", ctype: str = "text/plain") -> dict:
    return {"statusCode": status, "headers": {"content-type": ctype}, "body": body}


def _config() -> dict:
    """app_secret and verify_token from Parameter Store, cached while warm."""
    global _secrets
    if _secrets is None:
        prefix = os.environ.get("WA_PARAM_PREFIX", "/kavach/wa")
        res = _ssm.get_parameters(Names=[f"{prefix}/app_secret", f"{prefix}/verify_token"], WithDecryption=True)
        found = {p["Name"].rsplit("/", 1)[1]: p["Value"] for p in res["Parameters"]}
        if len(found) < 2:
            return {}
        _secrets = found
    return _secrets


def digits(phone) -> str:
    return re.sub(r"\D", "", str(phone or ""))


# ---------------------------------------------------------------- GET: verify handshake

def verify(event) -> dict:
    q = event.get("queryStringParameters") or {}
    expected = _config().get("verify_token")
    if (q.get("hub.mode") == "subscribe" and expected
            and hmac.compare_digest(q.get("hub.verify_token", ""), expected)):
        _log(route="GET", outcome="verified")
        return _resp(200, q.get("hub.challenge", ""))
    _log(route="GET", outcome="verify_refused")
    return _resp(403, "forbidden")


# ---------------------------------------------------------------- POST: signature

def raw_body(event) -> bytes:
    raw = event.get("body") or ""
    return base64.b64decode(raw) if event.get("isBase64Encoded") else raw.encode("utf-8")


def signature_ok(body: bytes, header: str | None, secret: str) -> bool:
    if not header or not header.startswith("sha256=") or not secret:
        return False
    want = hmac.new(secret.encode("utf-8"), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(header[7:], want)


# ---------------------------------------------------------------- POST: messages

def tap_of(msg: dict) -> str | None:
    """The button payload from either shape Meta uses, or None."""
    if msg.get("type") == "button":
        return (msg.get("button") or {}).get("payload")
    if msg.get("type") == "interactive":
        inter = msg.get("interactive") or {}
        if inter.get("type") == "button_reply":
            return (inter.get("button_reply") or {}).get("id")
    return None


def messages_of(payload: dict):
    for entry in payload.get("entry") or []:
        for change in entry.get("changes") or []:
            if change.get("field") != "messages":
                continue
            for msg in (change.get("value") or {}).get("messages") or []:
                yield msg


def first_time(message_id: str) -> bool:
    """Records the id in WaEvents; False if it was already there (a Meta retry)."""
    try:
        _table("WAEVENTS_TABLE").put_item(
            Item={"messageId": message_id, "seenAt": _now(), "expiresAt": int(time.time()) + DEDUP_TTL_S},
            ConditionExpression="attribute_not_exists(messageId)",
        )
        return True
    except ClientError as e:
        if e.response["Error"]["Code"] == "ConditionalCheckFailedException":
            return False
        raise


def staff_by_phone(sender: str) -> str | None:
    """The staffId whose WhatsApp number sent this. Staff is a handful of rows: a scan is fine."""
    want = digits(sender)
    if not want:
        return None
    table, kwargs = _table("STAFF_TABLE"), {"ProjectionExpression": "staffId, waPhone"}
    while True:
        page = table.scan(**kwargs)
        for s in page.get("Items", []):
            if digits(s.get("waPhone")) == want:
                return s["staffId"]
        if "LastEvaluatedKey" not in page:
            return None
        kwargs["ExclusiveStartKey"] = page["LastEvaluatedKey"]


def forget(message_id: str | None) -> None:
    """Removes a message id from WaEvents, so Meta's retry of it is processed."""
    if not message_id:
        return
    try:
        _table("WAEVENTS_TABLE").delete_item(Key={"messageId": message_id})
    except ClientError:
        pass  # worst case the retry is skipped as a duplicate; the dashboard button is the backup


def handle_tap(payload: str, sender: str) -> str:
    """Returns an outcome word for the log. referralsFn decides whether this person may answer
    (the referral's CHO while it waits; the CHO or block officer once escalated) and records it."""
    m = TAP.match(payload or "")
    if not m:
        return "bad_payload"
    referral_id, decision = m.groups()
    actor = staff_by_phone(sender)
    if not actor:
        return "unknown_sender"
    res = _lambda.invoke(
        FunctionName=os.environ["REFERRALS_FN"],
        Payload=json.dumps({"action": "apply_decision", "referralId": referral_id, "decision": decision,
                            "actorId": actor, "via": "whatsapp"}).encode(),
    )
    out = json.loads(res["Payload"].read() or b"{}")
    if res.get("FunctionError"):
        return "referrals_error"
    return "accepted" if out.get("ok") else out.get("reason", "refused")


def incoming(event) -> dict:
    body = raw_body(event)
    headers = {k.lower(): v for k, v in (event.get("headers") or {}).items()}
    if not signature_ok(body, headers.get("x-hub-signature-256"), _config().get("app_secret", "")):
        _log(route="POST", outcome="bad_signature")
        return _resp(401, "bad signature")

    try:
        payload = json.loads(body or b"{}")
    except json.JSONDecodeError:
        _log(route="POST", outcome="not_json")
        return _resp(200, "ok")

    outcomes: dict[str, int] = {}
    retry = False
    for msg in messages_of(payload):
        msg_id = msg.get("id")
        try:
            if not msg_id or not first_time(msg_id):
                outcome = "duplicate"
            else:
                tap = tap_of(msg)
                outcome = handle_tap(tap, msg.get("from")) if tap is not None else f"msg_{msg.get('type')}"
        except Exception as e:  # noqa: BLE001 - handled below: forget the id so Meta's retry is processed
            outcome = f"error_{type(e).__name__}"
        if outcome.startswith("error_") or outcome == "referrals_error":
            # Don't lose the CHO's answer: un-record the id and ask Meta to retry. The other
            # messages in this batch are already recorded, so the retry skips them.
            forget(msg_id)
            retry = True
        outcomes[outcome] = outcomes.get(outcome, 0) + 1
    _log(route="POST", outcomes=outcomes, retry=retry)
    if retry:
        return _resp(500, "retry")
    return _resp(200, "ok")


# ---------------------------------------------------------------- entry

def handler(event, context):
    method = (event.get("requestContext") or {}).get("http", {}).get("method") \
        or (event.get("routeKey") or " ").split(" ")[0]
    try:
        if method == "GET":
            return verify(event)
        if method == "POST":
            return incoming(event)
        return _resp(405, "method not allowed")
    except Exception as e:
        _log(route=method, error="internal", kind=type(e).__name__)
        return _resp(500, "error")
