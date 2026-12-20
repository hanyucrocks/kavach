"""waSendFn: send_whatsapp() for every WhatsApp send. Internal only: invoked by Step Functions,
referralsFn, emergencyFn and watchlistFn, never through the API.

Owner: Member B. Contract: docs/SPEC.md §4, template text: docs/TEMPLATES.md.

Actions (event["action"]):
  case_alert      ReferralFlow NotifyCHO (waitForTaskToken). Saves the task token on the referral,
                  then sends kavach_case_alert to the CHO with payloads {referralId}:BRING|HOME|ESC.
  sla_escalation  ReferralFlow SlaEscalate. PENDING_CHO -> ESCALATED_SLA, kavach_sla_escalation to the
                  block officer (skipped if the CHO answered first).
  followup        ReferralFlow FollowUpDue. ADVISED -> FOLLOW_UP_DUE, kavach_followup to the ASHA.
  cho_reply       From referralsFn record_advice. kavach_cho_reply to the ASHA.
  emergency       From emergencyFn. kavach_emergency to the CHO and block officer, once.
  hospital_check  EmergencyFlow, 2 h after the call (demo: 2 min): if nobody has answered
                  "Reached hospital?", a free-form reminder to the CHO and block officer.
  watchlist       From watchlistFn, once per list (watchlistFn holds the claim): kavach_watchlist to
                  the village's ASHA. watchlistFn builds the 3 params: temperature, the homes line
                  (first names and household codes), the app link.
  text            Free-form text to one staff member (testing inside the 24-hour window).

A failed send never raises: the referral keeps its token, so the CHO dashboard reply still works
(plan §15 fallback). If a template isn't approved yet, the same text goes as a free-form message,
which Meta delivers inside the recipient's 24-hour window (plan §13 Thu 18:00 fallback).

Privacy: never log phone numbers, names or message text. Logs carry action, template, outcome.
"""
import json
import os
import re
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

import boto3
from boto3.dynamodb.conditions import Attr
from botocore.exceptions import ClientError

FN = "waSendFn"
DEMO_MODE = os.environ.get("DEMO_MODE", "true").lower() != "false"
GRAPH = "https://graph.facebook.com/" + os.environ.get("WA_GRAPH_VERSION", "v23.0")
LANG = "hi"

# Referral status values: v2 draft §8 and PLAN-CHANGES row 28 (SPEC §6 item 3), pending A's OK.
STATUS_PENDING = "PENDING_CHO"
STATUS_ADVISED = "ADVISED"
STATUS_ESCALATED = "ESCALATED_SLA"
STATUS_FOLLOW_UP = "FOLLOW_UP_DUE"
CLOSED = {"COMPLETED", "NOT_COMPLETED"}
SYSTEM = "system"
HISTORY_SET = "statusHistory = list_append(if_not_exists(statusHistory, :empty), :h)"

ACTIONS = ("BRING", "HOME", "ESC")

# --- Hindi values for the template variables. RED and the advice lines come from TEMPLATES.md;
# the other triage and age labels are B's drafts, for A to check.
TRIAGE_HI = {
    "EMERGENCY": "🚨 आपातकाल (EMERGENCY)",
    "RED": "🔴 गंभीर (RED)",
    "YELLOW": "🟡 जल्द देखें (YELLOW)",
    "GREEN": "🟢 घर पर देखभाल (GREEN)",  # "home care", not "normal": no verdict on the patient
}
AGE_HI = {
    "lt2m": "2 महीने से कम",
    "2to12m": "2 से 12 महीने",
    "1to5y": "1 से 5 साल",
    "60to74y": "60 से 74 साल",
    "75plus": "75 साल या अधिक",
}
ADVICE_HI = {
    "BRING": "आज ही उप-स्वास्थ्य केंद्र लाएँ।",
    "HOME": "घर पर देखभाल करें, 48 घंटे बाद फिर से जाँच होगी।",
    "ESC": "केस डॉक्टर को भेजा गया है, उनके जवाब का इंतज़ार करें।",
}
BUTTONS_HI = {"BRING": "आज लाएँ", "HOME": "घर पर देखभाल", "ESC": "डॉक्टर को भेजें"}
SLA_HI = {True: {"RED": "1 मिनट", "YELLOW": "1 मिनट"}, False: {"RED": "2 घंटे", "YELLOW": "12 घंटे"}}
FOOTER_HI = "साँस गिनने में मदद, यह निदान नहीं है"

# Template bodies exactly as submitted (docs/TEMPLATES.md), used for the free-form fallback.
BODIES = {
    "kavach_watchlist": (
        "आज रात तापमान {1}°C तक गिरने का अनुमान है।\nकल सुबह सबसे पहले इन घरों में जाएँ: {2}\n"
        "हर घर का कारण और रास्ता ऐप में देखें: {3}\nयह सूची मौसम और पिछली जाँच के आधार पर बनी है।"
    ),
    "kavach_case_alert": (
        "नया केस (आशा की जाँच से):\n{1}, उम्र {2}\nसाँस: {3}/मिनट\nस्थिति: {4}\nआशा: {5}\n"
        "कृपया नीचे दिए किसी एक बटन से सलाह भेजें।"
    ),
    "kavach_cho_reply": "CHO का जवाब आ गया है।\n{1} के लिए सलाह: {2}\nपूरी जानकारी ऐप में देखें।",
    "kavach_followup": "आज {1} का फ़ॉलो-अप है।\nघर जाकर साँस दोबारा गिनें और ऐप में दर्ज करें।",
    "kavach_emergency": "🚨 आपातकाल: {1}\nलक्षण: {2}\nआशा ने {3} बजे {4} पर कॉल किया।\nलोकेशन: {5}\nकृपया तुरंत ध्यान दें।",
    "kavach_sla_escalation": (
        "समय पर जवाब नहीं मिला।\n{1} का केस ({2}, साँस {3}/मिनट) CHO को भेजा गया था, पर {4} में जवाब नहीं आया।\n"
        "आशा: {5}\nकृपया आज ही देखें।"
    ),
}

# The emergency signs' Hindi, for kavach_emergency {{2}}. Must match triage_rules.json
# (backend/tests/test_whatsapp.py checks it): waSendFn can't read the visits folder.
EMERGENCY_SIGNS_HI = {
    "not_breathing": "साँस नहीं ले रहा / हाँफ रहा",
    "struggling": "साँस लेने में बहुत तकलीफ़",
    "blue_lips": "होंठ या जीभ नीले",
    "cannot_wake": "जगाने पर नहीं जागता",
    "fitting_now": "अभी दौरा पड़ रहा है",
    "cold_unresponsive": "बहुत ठंडा और कोई प्रतिक्रिया नहीं",
}
BUTTON_ONLY_HI = "आपातकाल बटन दबाया गया"
IST = timezone(timedelta(hours=5, minutes=30))  # India has no daylight saving

# Meta error codes that mean "this template can't be used yet": fall back to free-form.
TEMPLATE_NOT_READY = {132000, 132001, 132015, 132016}

_ddb = boto3.resource("dynamodb")
_ssm = boto3.client("ssm")
_secrets: dict | None = None


class SendError(Exception):
    def __init__(self, code: int | None, kind: str):
        super().__init__(kind)
        self.code, self.kind = code, kind


# ---------------------------------------------------------------- helpers

def _log(**fields):
    print(json.dumps({"fn": FN, **fields}))


def _table(env: str):
    return _ddb.Table(os.environ[env])


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _wa_config() -> dict | None:
    """token and phone_number_id from Parameter Store, cached while the Lambda is warm."""
    global _secrets
    if _secrets is None:
        prefix = os.environ.get("WA_PARAM_PREFIX", "/kavach/wa")
        names = [f"{prefix}/token", f"{prefix}/phone_number_id"]
        res = _ssm.get_parameters(Names=names, WithDecryption=True)
        found = {p["Name"].rsplit("/", 1)[1]: p["Value"] for p in res["Parameters"]}
        if len(found) < 2:
            return None  # not cached: picks the values up once they are created
        _secrets = found
    return _secrets


def clean(value) -> str:
    """Meta refuses variable values with newlines, tabs or more than 4 spaces in a row."""
    s = re.sub(r"[\r\n\t]+", " ", str(value))
    s = re.sub(r" {4,}", "   ", s).strip()
    return s[:1000] or "-"


def digits(phone) -> str:
    return re.sub(r"\D", "", str(phone or ""))


def render(template: str, params: list[str]) -> str:
    text = BODIES[template]
    for i, p in enumerate(params, start=1):
        text = text.replace("{%d}" % i, p)
    return text


# ---------------------------------------------------------------- the one sender

def _post(payload: dict) -> str:
    cfg = _wa_config()
    if not cfg:
        raise SendError(None, "wa_not_configured")
    req = urllib.request.Request(
        f"{GRAPH}/{cfg['phone_number_id']}/messages",
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={"Authorization": f"Bearer {cfg['token']}", "Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as r:
            return json.load(r)["messages"][0]["id"]
    except urllib.error.HTTPError as e:
        try:
            err = json.load(e).get("error", {})
        except (ValueError, AttributeError):
            err = {}
        raise SendError(err.get("code"), "meta_error") from None
    except (urllib.error.URLError, TimeoutError):
        raise SendError(None, "network") from None


def send_whatsapp(to: str, *, template: str | None = None, params: list | None = None,
                  buttons: list[tuple[str, str]] | None = None, text: str | None = None) -> str:
    """Every WhatsApp send in Kavach goes through here. Returns Meta's message id.

    template + params (+ buttons as [(payload, title)]): an approved template. If Meta says the
    template isn't usable yet, the rendered body goes free-form instead (interactive reply buttons
    when there are buttons), which arrives only inside the recipient's 24-hour window.
    text: a plain free-form message.
    """
    to = digits(to)
    if not to:
        raise SendError(None, "no_phone")
    base = {"messaging_product": "whatsapp", "recipient_type": "individual", "to": to}

    if template is None:
        return _post({**base, "type": "text", "text": {"body": text or ""}})

    params = [clean(p) for p in (params or [])]
    components = [{"type": "body", "parameters": [{"type": "text", "text": p} for p in params]}]
    for i, (payload, _title) in enumerate(buttons or []):
        components.append({"type": "button", "sub_type": "quick_reply", "index": str(i),
                           "parameters": [{"type": "payload", "payload": payload}]})
    try:
        return _post({**base, "type": "template",
                      "template": {"name": template, "language": {"code": LANG}, "components": components}})
    except SendError as e:
        if e.code not in TEMPLATE_NOT_READY:
            raise
        _log(template=template, fallback="freeform", code=e.code)

    body = render(template, params)
    if buttons:
        return _post({**base, "type": "interactive", "interactive": {
            "type": "button",
            "body": {"text": body},
            "footer": {"text": FOOTER_HI},
            "action": {"buttons": [{"type": "reply", "reply": {"id": p, "title": t[:20]}} for p, t in buttons]},
        }})
    return _post({**base, "type": "text", "text": {"body": body}})


# ---------------------------------------------------------------- lookups

def _referral(referral_id: str) -> dict:
    item = _table("REFERRALS_TABLE").get_item(Key={"referralId": referral_id}).get("Item")
    if not item:
        raise LookupError("referral_not_found")
    return item


def _person(person_id: str) -> dict:
    return _table("PEOPLE_TABLE").get_item(Key={"personId": person_id}).get("Item") or {}


def _staff(staff_id: str | None) -> dict:
    if not staff_id:
        return {}
    return _table("STAFF_TABLE").get_item(Key={"staffId": staff_id}).get("Item") or {}


def _staff_by_role(role: str, village: str | None = None) -> dict:
    """The CHO for a village, or the block officer. Staff is a handful of rows: a scan is fine."""
    table, kwargs, found = _table("STAFF_TABLE"), {"FilterExpression": Attr("role").eq(role)}, []
    while True:
        page = table.scan(**kwargs)
        found += page.get("Items", [])
        if "LastEvaluatedKey" not in page:
            break
        kwargs["ExclusiveStartKey"] = page["LastEvaluatedKey"]
    if village:
        found = [s for s in found if s.get("village") == village] or found
    found.sort(key=lambda s: s["staffId"])
    return found[0] if found else {}


def _who(person: dict) -> str:
    """First name and household code: all a message may say about the patient."""
    code = person.get("householdId")
    return f"{person.get('firstName', '?')} ({code})" if code else person.get("firstName", "?")


def _asha_label(referral: dict, person: dict) -> str:
    asha = _staff(referral.get("ashaId"))
    first = (asha.get("name") or "ASHA").split()[0]
    place = person.get("villageName") or person.get("village") or ""
    return f"{first}, {place}" if place else first


def _count(referral: dict) -> str:
    c = referral.get("countForTriage", referral.get("breathsPerMin"))
    return str(int(c)) if c is not None else "-"


def _history(status: str) -> dict:
    return {":h": [{"status": status, "at": _now(), "actorId": SYSTEM}], ":empty": []}


def _move(referral_id: str, from_status: str, to_status: str, extra: str = "") -> bool:
    """Conditional status change with a history entry; False if the referral had moved on.

    `extra` may use :n (now). DynamoDB refuses a value the expression doesn't use, so :n is passed
    only when `extra` uses it: the follow-up move has no extra and failed on Fri 18 Dec."""
    values = {":to": to_status, ":from": from_status, **_history(to_status)}
    if ":n" in extra:
        values[":n"] = _now()
    try:
        _table("REFERRALS_TABLE").update_item(
            Key={"referralId": referral_id},
            UpdateExpression=f"SET #s = :to, {HISTORY_SET}{extra}",
            ConditionExpression="#s = :from",
            ExpressionAttributeNames={"#s": "status"},
            ExpressionAttributeValues=values,
        )
        return True
    except ClientError as e:
        if e.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise
        return False


def _note_sent(referral_id: str, message_id: str, extra: dict | None = None) -> None:
    sets, values = ["waMessageIds = list_append(if_not_exists(waMessageIds, :empty), :m)"], \
        {":m": [message_id], ":empty": []}
    for i, (k, v) in enumerate((extra or {}).items()):
        sets.append(f"{k} = :x{i}")
        values[f":x{i}"] = v
    _table("REFERRALS_TABLE").update_item(
        Key={"referralId": referral_id},
        UpdateExpression="SET " + ", ".join(sets),
        ExpressionAttributeValues=values,
    )


# ---------------------------------------------------------------- actions

def case_alert(event: dict) -> dict:
    referral_id, token = event["referralId"], event["taskToken"]
    referral = _referral(referral_id)
    person = _person(referral["personId"])
    cho = _staff_by_role("CHO", referral.get("village"))

    # Save the token first: the dashboard reply works even if WhatsApp fails.
    # Only while the referral waits (visitsFn creates it PENDING_CHO).
    try:
        _table("REFERRALS_TABLE").update_item(
            Key={"referralId": referral_id},
            UpdateExpression="SET taskToken = :t, choId = :c, notifiedAt = :n",
            ConditionExpression="#s = :pending",
            ExpressionAttributeNames={"#s": "status"},
            ExpressionAttributeValues={":t": token, ":c": cho.get("staffId", ""), ":n": _now(),
                                       ":pending": STATUS_PENDING},
        )
    except ClientError as e:
        if e.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise
        return {"ok": False, "reason": "not_waiting"}
    tri = event.get("triage") or referral.get("triage")
    params = [_who(person), AGE_HI.get(person.get("ageGroup"), person.get("ageGroup", "-")),
              _count(referral), TRIAGE_HI.get(tri, tri), _asha_label(referral, person)]
    buttons = [(f"{referral_id}:{a}", BUTTONS_HI[a]) for a in ACTIONS]
    msg_id = send_whatsapp(cho.get("waPhone"), template="kavach_case_alert", params=params, buttons=buttons)
    _note_sent(referral_id, msg_id)
    return {"ok": True, "messageId": msg_id}


def sla_escalation(event: dict) -> dict:
    referral_id = event["referralId"]
    referral = _referral(referral_id)
    person = _person(referral["personId"])
    officer = _staff_by_role("BLOCK")
    tri = event.get("triage") or referral.get("triage")

    # The token timed out: clear it and mark the escalation. Conditional, so a CHO reply that
    # landed in the same second wins and the block officer isn't alerted for nothing.
    if not _move(referral_id, STATUS_PENDING, STATUS_ESCALATED, ", escalatedAt = :n REMOVE taskToken"):
        return {"ok": True, "skipped": "already_answered"}

    params = [_who(person), TRIAGE_HI.get(tri, tri), _count(referral),
              SLA_HI[DEMO_MODE].get(tri, "-"), _asha_label(referral, person)]
    msg_id = send_whatsapp(officer.get("waPhone"), template="kavach_sla_escalation", params=params)
    _note_sent(referral_id, msg_id)
    return {"ok": True, "messageId": msg_id}


def followup(event: dict) -> dict:
    referral = _referral(event["referralId"])
    person = _person(referral["personId"])
    asha = _staff(referral.get("ashaId"))
    if referral.get("status") in CLOSED:  # an early follow-up visit closed it: nothing to remind her of
        return {"ok": True, "skipped": "closed"}
    # ADVISED -> FOLLOW_UP_DUE. An escalated case nobody answered stays ESCALATED_SLA on the block view.
    _move(referral["referralId"], STATUS_ADVISED, STATUS_FOLLOW_UP)
    msg_id = send_whatsapp(asha.get("waPhone"), template="kavach_followup", params=[_who(person)])
    _note_sent(referral["referralId"], msg_id, {"followUpSentAt": _now()})
    return {"ok": True, "messageId": msg_id}


def cho_reply(event: dict) -> dict:
    decision = event.get("decision")
    referral = _referral(event["referralId"])
    person = _person(referral["personId"])
    asha = _staff(referral.get("ashaId"))
    advice = ADVICE_HI.get(decision) or clean(event.get("advice") or "-")
    msg_id = send_whatsapp(asha.get("waPhone"), template="kavach_cho_reply", params=[_who(person), advice])
    _note_sent(referral["referralId"], msg_id, {"replySentAt": _now()})
    return {"ok": True, "messageId": msg_id}


def _map_link(referral: dict, person: dict) -> str:
    """The phone's pin if it sent one, else the household's location from the register."""
    loc = referral.get("location") or ({"lat": person["lat"], "lon": person["lon"]} if "lat" in person else None)
    if not loc:
        return "-"
    return f"https://maps.google.com/?q={float(loc['lat']):.5f},{float(loc['lon']):.5f}"


def _send_each(phones: list, **message) -> tuple[list[str], SendError | None]:
    """Sends to each phone; one failing doesn't stop the other."""
    ids, error = [], None
    for phone in phones:
        try:
            ids.append(send_whatsapp(phone, **message))
        except SendError as e:
            error = e
    return ids, error


def emergency(event: dict) -> dict:
    referral = _referral(event["referralId"])
    person = _person(referral["personId"])
    signs = [EMERGENCY_SIGNS_HI[s] for s in referral.get("signs", []) if s in EMERGENCY_SIGNS_HI]
    first_call = (referral.get("calls") or [{}])[0]
    line = first_call.get("line", "-")
    called = referral.get("ambulanceCalledAt")
    at = datetime.fromisoformat(called).astimezone(IST).strftime("%H:%M") if called else "-"
    params = [
        _who(person),
        ", ".join(signs) or BUTTON_ONLY_HI,
        at,
        # Demo mode dials a team phone, never 108: say so, and never put that number in a message.
        f"डेमो नंबर ({line})" if DEMO_MODE else line,
        _map_link(referral, person),
    ]
    recipients = [_staff_by_role("CHO", referral.get("village")), _staff_by_role("BLOCK")]
    ids, error = _send_each([r.get("waPhone") for r in recipients if r], template="kavach_emergency", params=params)
    for msg_id in ids:
        _note_sent(referral["referralId"], msg_id, {"alertSentAt": _now()})
    if not ids:
        if error:
            raise error
        # Nobody has a WhatsApp number: nothing was sent, so emergencyFn must not say "alerted".
        return {"ok": False, "reason": "no_recipients"}
    return {"ok": True, "messageIds": ids}


def hospital_check(event: dict) -> dict:
    referral = _referral(event["referralId"])
    if referral.get("status") != "EMERGENCY_OPEN":
        return {"ok": True, "skipped": "answered"}
    person = _person(referral["personId"])
    wait = "2 मिनट" if DEMO_MODE else "2 घंटे"
    text_hi = (f"रिमाइंडर: {_who(person)} का आपातकाल {wait} पहले दर्ज हुआ था। "
               "आशा ने अभी तक नहीं बताया कि मरीज़ अस्पताल पहुँचे या नहीं। कृपया पता करें।")
    recipients = [_staff_by_role("CHO", referral.get("village")), _staff_by_role("BLOCK")]
    # Free-form: arrives only inside each recipient's 24-hour window (no template for this yet).
    ids, error = _send_each([r.get("waPhone") for r in recipients if r], text=text_hi)
    for msg_id in ids:
        _note_sent(referral["referralId"], msg_id, {"hospitalReminderAt": _now()})
    if not ids and error:
        raise error
    return {"ok": True, "messageIds": ids}


def watchlist(event: dict) -> dict:
    """kavach_watchlist to the ASHA. Answers ok: True only when Meta took the message, so watchlistFn
    can release its claim and retry a failed one."""
    params = event.get("params")
    if event.get("template", "kavach_watchlist") != "kavach_watchlist" or not isinstance(params, list) or len(params) != 3:
        return {"ok": False, "reason": "bad_request"}
    asha = _staff(event.get("staffId"))
    if asha.get("role") != "ASHA":
        raise LookupError("asha_not_found")
    msg_id = send_whatsapp(asha.get("waPhone"), template="kavach_watchlist", params=params)
    return {"ok": True, "messageId": msg_id}


def text(event: dict) -> dict:
    staff = _staff(event.get("staffId"))
    msg_id = send_whatsapp(staff.get("waPhone"), text=str(event.get("text") or "Kavach test"))
    return {"ok": True, "messageId": msg_id}


HANDLERS = {"case_alert": case_alert, "sla_escalation": sla_escalation, "followup": followup,
            "cho_reply": cho_reply, "emergency": emergency, "hospital_check": hospital_check,
            "watchlist": watchlist, "text": text}


# ---------------------------------------------------------------- entry

def handler(event, context):
    action = event.get("action")
    if event.get("routeKey") is not None:  # never public; refuse if ever wired to the API
        _log(action=action, error="public_call")
        return {"statusCode": 404, "body": ""}
    fn = HANDLERS.get(action)
    if fn is None:
        _log(action=action, error="unknown_action")
        return {"ok": False, "reason": "unknown_action"}
    try:
        result = fn(event)
        _log(action=action, ok=True)
        return result
    except SendError as e:
        # Don't fail the execution: the token is saved and the dashboard is the backup.
        _log(action=action, ok=False, reason=e.kind, code=e.code)
        return {"ok": False, "reason": e.kind, "code": e.code}
    except LookupError as e:
        _log(action=action, ok=False, reason=str(e))
        return {"ok": False, "reason": str(e)}
