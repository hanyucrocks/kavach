"""watchlistFn: GET /watchlist and the 6 PM IST cold-night check (plan v2 section 7).

Owner: Member A. Contract: docs/SPEC.md (GET /watchlist). The rules are in watchlist.py and the
points in rules.json.

Events:
  GET /watchlist?village=&date=    API Gateway. The list for that IST date or, with no date, the
                                   latest one. Each home's status and attempts are worked out from
                                   Visits when read (row 22).
  {} or {"action": "nightly"}      EventBridge Scheduler at 6 PM IST: a list for every village,
                                   then kavach_watchlist to the village's ASHA through waSendFn.
                                   Demo mode only: on a warm night the list is made for a
                                   "Simulated forecast" instead, and no WhatsApp is sent.
  {"action": "generate", "village": "DEMO-RAMPUR", ...}
                                   One village, invoked directly. Demo mode only: "simulateMinC": 5
                                   (labelled "Simulated forecast"), "availableMin": 30 (E2E scenario
                                   E), "forecastUnavailable": true (scenario F) and "resend": true.
                                   "send": false makes the list without WhatsApp. Each list's
                                   message goes once: a re-run doesn't send it again (E2E step 3).

Privacy: never log names, phone numbers or bodies. Logs carry route, village, counts and flags.
"""
import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

import boto3
from boto3.dynamodb.conditions import Attr
from botocore.exceptions import ClientError

import watchlist as wl

FN = "watchlistFn"
DEMO_MODE = os.environ.get("DEMO_MODE", "true").lower() != "false"
APP_URL = os.environ.get("APP_URL", "")
OPEN_METEO = "https://api.open-meteo.com/v1/forecast"
DAILY = ("temperature_2m_min", "temperature_2m_max", "apparent_temperature_min", "wind_speed_10m_max")
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
LATEST_DAYS_BACK = 2  # with no date, look back this far for the latest list
DEMO_WARM_NIGHT_MIN_C = 5  # the pretend minimum that keeps the hosted demo's list from being empty

_ddb = boto3.resource("dynamodb")
_lambda = boto3.client("lambda")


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


def _to_ddb(value):
    """Floats to Decimal, as DynamoDB needs."""
    return json.loads(json.dumps(value), parse_float=Decimal)


def _from_ddb(value):
    return json.loads(json.dumps(value, default=_plain))


def _resp(status: int, body: dict) -> dict:
    return {
        "statusCode": status,
        "headers": {"content-type": "application/json"},
        "body": json.dumps(body, default=_plain, ensure_ascii=False),
    }


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _log(**fields):
    print(json.dumps({"fn": FN, **fields}))


def _scan(env: str, **kwargs) -> list[dict]:
    table, items = _table(env), []
    while True:
        page = table.scan(**kwargs)
        items += page.get("Items", [])
        if "LastEvaluatedKey" not in page:
            break
        kwargs["ExclusiveStartKey"] = page["LastEvaluatedKey"]
    return _from_ddb(items)


def _group(rows: list[dict], ids: set[str]) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = {}
    for r in rows:
        if r.get("personId") in ids:
            out.setdefault(r["personId"], []).append(r)
    return out


def _stored(village: str, day: date) -> dict | None:
    item = _table("WATCHLISTS_TABLE").get_item(Key={"villageDate": f"{village}#{day.isoformat()}"}).get("Item")
    return _from_ddb(item) if item else None


def _visits_for(ids: set[str]) -> dict[str, list[dict]]:
    # A village has tens of homes: one scan beats a query per person. Revisit past a few thousand visits.
    return _group(_scan("VISITS_TABLE"), ids)


# ---------------------------------------------------------------- forecast

def fetch_forecast(at: tuple[float, float] | None, for_day: date, place: str) -> dict:
    """Tomorrow's minimum from Open-Meteo at the village centre, with its source, time and place.
    Any failure gives a forecast with minC None: "forecast unavailable", never a warm night."""
    label = {"source": "Open-Meteo", "fetchedAt": _now().isoformat(timespec="seconds"), "place": place,
             "simulated": False, "forDate": for_day.isoformat(), "minC": None}
    if at is None:
        _log(action="forecast", error="no_location")
        return {**label, "source": None}
    query = urllib.parse.urlencode({
        "latitude": f"{at[0]:.2f}", "longitude": f"{at[1]:.2f}",  # about 1 km: the village, not a home
        "daily": ",".join(DAILY), "timezone": "Asia/Kolkata", "forecast_days": 3,
    })
    try:
        with urllib.request.urlopen(f"{OPEN_METEO}?{query}", timeout=8) as r:
            daily = json.load(r)["daily"]
        i = daily["time"].index(for_day.isoformat())

        def at_day(key):
            v = (daily.get(key) or [None] * (i + 1))[i]
            return float(v) if isinstance(v, (int, float)) else None

        return {**label, "minC": at_day("temperature_2m_min"), "maxC": at_day("temperature_2m_max"),
                "apparentMinC": at_day("apparent_temperature_min"), "windMaxKmh": at_day("wind_speed_10m_max")}
    except (urllib.error.URLError, TimeoutError, OSError, ValueError, KeyError, IndexError, TypeError) as e:
        _log(action="forecast", error=type(e).__name__)
        return {**label, "source": None}


def unavailable_forecast(for_day: date, place: str) -> dict:
    return {"source": None, "fetchedAt": _now().isoformat(timespec="seconds"), "place": place,
            "simulated": False, "forDate": for_day.isoformat(), "minC": None}


def simulated_forecast(min_c: float, for_day: date, place: str) -> dict:
    return {"source": "Simulated forecast", "fetchedAt": _now().isoformat(timespec="seconds"), "place": place,
            "simulated": True, "forDate": for_day.isoformat(), "minC": float(min_c)}


# ---------------------------------------------------------------- make a list

def _asha(village: str) -> dict:
    staff = [s for s in _scan("STAFF_TABLE", FilterExpression=Attr("role").eq("ASHA")) if s.get("village") == village]
    return min(staff, key=lambda s: s["staffId"], default={})


def _referrals(village: str) -> list[dict]:
    try:
        return _scan("REFERRALS_TABLE", FilterExpression=Attr("village").eq(village))
    except ClientError as e:
        if e.response["Error"]["Code"] not in ("AccessDeniedException", "ResourceNotFoundException"):
            raise
        _log(action="generate", warning="referrals_unreadable")  # tier 1 still comes from Visits and lastTriage
        return []


def generate(village: str, *, simulate_min_c=None, available_min=None, forecast_unavailable: bool = False,
             send: bool = True, resend: bool = False, simulate_if_warm: bool = False,
             now: datetime | None = None) -> dict:
    now = now or _now()
    people = _scan("PEOPLE_TABLE", FilterExpression=Attr("village").eq(village))
    if not people:
        raise BadRequest("no people in this village", status=404, reason="unknown_village")
    ids = {p["personId"] for p in people}
    visits = _visits_for(ids)
    referrals = _group(_referrals(village), ids)
    asha = _asha(village)

    today = wl.ist_date(now)
    existing = _stored(village, today)
    previous = _stored(village, today - timedelta(days=1))
    start = wl.centre(people)
    place = f"{people[0].get('villageName') or village} centre"
    tomorrow = today + timedelta(days=1)
    if (forecast_unavailable or simulate_min_c is not None or resend) and not DEMO_MODE:
        _log(action="generate", warning="demo_switches_ignored")
        forecast_unavailable, simulate_min_c, resend = False, None, False
    if forecast_unavailable:  # E2E scenario F: as if Open-Meteo were down
        forecast = unavailable_forecast(tomorrow, place)
    elif simulate_min_c is not None:
        forecast = simulated_forecast(simulate_min_c, tomorrow, place)
    else:
        forecast = fetch_forecast(start, tomorrow, place)
    # minC None is "forecast unavailable", not a warm night: it keeps its own tier-1-only list.
    pretend = (simulate_if_warm and DEMO_MODE and forecast["minC"] is not None
               and not wl.is_cold(forecast["minC"]))
    if pretend:
        forecast = simulated_forecast(DEMO_WARM_NIGHT_MIN_C, tomorrow, place)

    budget = asha.get("availableMin", wl.RULES["route"]["budgetMin"])
    if available_min is not None and DEMO_MODE:
        budget = available_min
    lst = wl.build(village, people, visits, referrals, forecast, budget, now,
                   previous=previous, since=(existing or {}).get("since"))
    lst["ashaId"] = asha.get("staffId")
    if existing and existing.get("waSentAt") and not resend:
        lst["waSentAt"] = existing["waSentAt"]  # E2E step 3: a re-run sends no second message
    _table("WATCHLISTS_TABLE").put_item(Item=_to_ddb(lst))

    if pretend:  # the message states a temperature: never tell anyone a warm night is cold
        sent, outcome = False, "warm_night"
    else:
        sent, outcome = (_send(lst, people, asha) if send else (False, "not_asked"))
    tier1 = sum(1 for i in lst["items"] if i["tier"] == 1)
    _log(action="generate", village=village, cold=lst["coldNight"], forecast=lst["forecastAvailable"],
         simulated=bool(forecast.get("simulated")), items=len(lst["items"]), tier1=tier1,
         uncovered=len(lst["uncovered"]), overrun=lst["route"]["tier1Overrun"], send=outcome)
    return {"ok": True, "villageDate": lst["villageDate"], "coldNight": lst["coldNight"],
            "forecastAvailable": lst["forecastAvailable"], "items": len(lst["items"]), "tier1": tier1,
            "uncovered": len(lst["uncovered"]), "sent": sent, "send": outcome}


def _send(lst: dict, people: list[dict], asha: dict) -> tuple[bool, str]:
    """kavach_watchlist to the ASHA, once per list: first names and household codes only. Only on a
    cold night with a forecast, because the message states the temperature; a tier-1-only list waits
    in the app. Returns (sent, outcome)."""
    if not lst["items"]:
        return False, "no_homes"
    if not lst["coldNight"]:
        return False, "no_forecast" if not lst["forecastAvailable"] else "warm_night"
    if not asha.get("staffId"):
        return False, "no_asha"
    if lst.get("waSentAt"):
        return False, "already_sent"
    key, at = lst["villageDate"], _now().isoformat(timespec="seconds")
    table = _table("WATCHLISTS_TABLE")
    try:  # claim first, so two runs at once still send one message
        table.update_item(Key={"villageDate": key}, UpdateExpression="SET waSentAt = :t",
                          ConditionExpression="attribute_not_exists(waSentAt)", ExpressionAttributeValues={":t": at})
    except ClientError as e:
        if e.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise
        return False, "already_sent"

    names = {p["personId"]: p.get("firstName") for p in people}
    params = [f"{round(lst['forecastMinC'], 1):g}", wl.homes_line(lst["items"], names), APP_URL or "Kavach"]
    payload = {"action": "watchlist", "staffId": asha["staffId"], "villageDate": key,
               "template": "kavach_watchlist", "params": params}
    try:
        res = _lambda.invoke(FunctionName=os.environ["WA_SEND_FN"], Payload=json.dumps(payload).encode())
        out = json.loads(res["Payload"].read() or b"{}")
        ok, why = bool(out.get("ok")), str(out.get("reason", "error"))
    except Exception as e:  # noqa: BLE001 - the list is saved; the app shows it either way
        ok, why = False, type(e).__name__
    if ok:
        lst["waSentAt"] = at
        return True, "sent"
    try:  # free the claim, so the next run tries again
        table.update_item(Key={"villageDate": key}, UpdateExpression="REMOVE waSentAt",
                          ConditionExpression="waSentAt = :t", ExpressionAttributeValues={":t": at})
    except ClientError as e:
        if e.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise
    return False, f"failed:{why}"


class NightlyFailed(RuntimeError):
    """The 6 PM run left a village without its list or its WhatsApp message."""


def nightly() -> dict:
    """Every village's list. If one fails, the others are still made, and then the run itself fails:
    Lambda tries a failed scheduled run twice more within minutes, and the NightlyListFailed alarm
    goes off. Running again is safe: a list already sent isn't sent twice (waSentAt)."""
    villages = sorted({p["village"] for p in _scan("PEOPLE_TABLE") if p.get("village")})
    done, failed = [], []
    for v in villages:
        try:
            done.append(generate(v, simulate_if_warm=True))
            if done[-1]["send"].startswith("failed:"):
                failed.append(v)
        except Exception as e:  # noqa: BLE001 - one village's failure doesn't stop the others
            _log(action="nightly", village=v, error=type(e).__name__)
            failed.append(v)
    if failed:  # village ids only: the message goes to the logs
        raise NightlyFailed(f"{len(failed)} of {len(villages)} villages failed: {', '.join(failed)}")
    return {"ok": True, "villages": len(villages), "lists": done}


# ---------------------------------------------------------------- GET /watchlist

def get_watchlist(event) -> dict:
    q = event.get("queryStringParameters") or {}
    village, day = q.get("village"), q.get("date")
    if not village:
        raise BadRequest("village is required")
    if day is not None and not DATE.match(day):
        raise BadRequest("date must be YYYY-MM-DD (the IST evening the list was made)")
    now = _now()
    if day:
        stored = _stored(village, date.fromisoformat(day))
    else:
        today = wl.ist_date(now)
        stored = next((s for back in range(LATEST_DAYS_BACK + 1)
                       if (s := _stored(village, today - timedelta(days=back)))), None)
    if not stored:
        _log(route="GET /watchlist", outcome="no_list")
        return _resp(404, {"ok": False, "reason": "no_list"})
    ids = {i["personId"] for i in stored.get("items", [])}
    view = wl.view(stored, _visits_for(ids), now)
    _log(route="GET /watchlist", outcome="ok", items=len(view["items"]),
         verified=sum(1 for i in view["items"] if i["status"] == wl.VERIFIED))
    return _resp(200, {"ok": True, "watchlist": view})


# ---------------------------------------------------------------- entry

def _num(v, field: str):
    if v is None:
        return None
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        raise BadRequest(f"{field} must be a number")
    return v


def handler(event, context):
    route = event.get("routeKey")  # set by API Gateway; None when invoked directly or by the schedule
    try:
        if route == "GET /watchlist":
            return get_watchlist(event)
        if route is not None:
            _log(route=route, error="no_route")
            return _resp(404, {"ok": False, "reason": "no_route"})
        action = event.get("action") or "nightly"
        if action == "nightly":
            return nightly()
        if action == "generate":
            if not event.get("village"):
                raise BadRequest("village is required")
            return generate(event["village"], simulate_min_c=_num(event.get("simulateMinC"), "simulateMinC"),
                            available_min=_num(event.get("availableMin"), "availableMin"),
                            forecast_unavailable=event.get("forecastUnavailable") is True,
                            send=event.get("send", True) is not False, resend=event.get("resend") is True)
        _log(action=action, error="unknown_action")
        return {"ok": False, "reason": "unknown_action"}
    except BadRequest as e:
        _log(route=route, action=event.get("action"), error=e.reason)
        body = {"ok": False, "reason": e.reason, "detail": e.detail}
        return _resp(e.status, body) if route else body

