"""Watch-list rules (plan v2 section 7): four risk dimensions, tiers, a walking route that fits the
ASHA's time, and each home's status.

Pure functions with no AWS: app.py reads the tables and the forecast and passes plain dicts in, so
every rule here can be tested on its own. The points live in rules.json, each with its source or
"team's choice".

Owner: Member A.
"""
from __future__ import annotations

import json
import math
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path

RULES = json.loads(Path(__file__).with_name("rules.json").read_text(encoding="utf-8"))

IST = timezone(timedelta(hours=5, minutes=30))
DAYS = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")
SEVERITY = {"EMERGENCY": 0, "RED": 1, "YELLOW": 2}
TRIAGE_BY_SEVERITY = {v: k for k, v in SEVERITY.items()}
UNVERIFIED, VERIFIED, UNREACHABLE = "UNVERIFIED", "VERIFIED", "UNREACHABLE"
CONDITIONS = {"copd": "COPD", "asthma": "Asthma", "heart_disease": "Heart disease"}
SHELTER = {"kutcha": "Kutcha house", "temporary": "Temporary shelter"}
FORECAST_FIELDS = ("source", "fetchedAt", "place", "simulated", "forDate", "minC", "maxC", "apparentMinC", "windMaxKmh")
STALE_FORECAST_H = 24


# ---------------------------------------------------------------- time

def parse_time(value) -> datetime | None:
    """An ISO-8601 time; one without an offset is taken as UTC, as every stored time is."""
    if not isinstance(value, str) or not value:
        return None
    try:
        t = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    return t if t.tzinfo else t.replace(tzinfo=timezone.utc)


def ist_date(now: datetime) -> date:
    return now.astimezone(IST).date()


def weekday(t: datetime) -> str:
    return DAYS[t.astimezone(IST).weekday()]


def _utc(now: datetime) -> str:
    return now.astimezone(timezone.utc).isoformat(timespec="seconds")


def _by_time(visits: list[dict]) -> list[dict]:
    """Visits with a readable time, oldest first."""
    return sorted((v for v in visits if parse_time(v.get("ts"))), key=lambda v: parse_time(v["ts"]))


def _seen(v: dict) -> bool:
    return v.get("outcome", "SEEN") == "SEEN"


# ---------------------------------------------------------------- 1. environment

def is_cold(min_c: float | None) -> bool:
    """A list is made on cold nights only: minimum 10 C or lower (IMD reference for the plains)."""
    return min_c is not None and min_c <= RULES["coldNight"]["maxMinC"]


def multiplier(min_c: float | None) -> float | None:
    """x1.0 at 10 C or lower, x1.3 at 7 C, x1.6 at 4 C; None on a warm night or with no forecast."""
    if min_c is None:
        return None
    for step in RULES["multipliers"]["steps"]:  # coldest first
        if min_c <= step["maxMinC"]:
            return step["x"]
    return None


# ---------------------------------------------------------------- 2. vulnerability

def vulnerability(person: dict) -> tuple[int, list[dict]]:
    """Points before the cold multiplier, each factor named. A missing detail adds nothing here;
    uncertainty() flags it instead."""
    v = RULES["vulnerability"]
    home = person.get("homeRisk") or {}
    conditions = set(person.get("conditions") or [])
    factors = []

    age = person.get("ageGroup")
    if age in v["age"]["points"]:
        factors.append({"name": v["age"]["labels"][age], "points": v["age"]["points"][age], "age": True})
    if person.get("livesAlone"):
        factors.append({"name": "Lives alone", "points": v["aloneOrNoCaregiver"]})
    elif home.get("caregiver") is False:  # counted once with living alone
        factors.append({"name": "No caregiver", "points": v["aloneOrNoCaregiver"]})
    breathing = [CONDITIONS[c] for c in v["chronicBreathing"]["conditions"] if c in conditions]
    if breathing:
        factors.append({"name": ", ".join(breathing), "points": v["chronicBreathing"]["points"]})
    if conditions & set(v["heartDisease"]["conditions"]):
        factors.append({"name": "Heart disease", "points": v["heartDisease"]["points"]})
    if home.get("heating") == "unsafe":
        factors.append({"name": "Unsafe heating", "points": v["unsafeHeating"]["points"]})
    if home.get("shelter") in v["kutchaOrTemporary"]["shelter"]:
        factors.append({"name": SHELTER[home["shelter"]], "points": v["kutchaOrTemporary"]["points"]})
    if home.get("warmBedding") is False:
        factors.append({"name": "No warm bedding", "points": v["noWarmBedding"]})
    if home.get("outdoorExposure") is True:
        factors.append({"name": "Outdoors at night", "points": v["outdoorExposure"]})
    return sum(f["points"] for f in factors), factors


# ---------------------------------------------------------------- 3. health now

def health_now(person: dict, visits: list[dict], referrals: list[dict], now: datetime) -> tuple[list[str], int | None]:
    """Tier-1 reasons and the worst severity (0 EMERGENCY, 1 RED, 2 YELLOW). None: not tier 1."""
    h = RULES["healthNow"]
    since = now - timedelta(days=h["lookbackDays"])
    reasons: list[str] = []
    worst: int | None = None

    def note(triage: str | None) -> None:
        nonlocal worst
        s = SEVERITY.get(triage or "")
        if s is not None and (worst is None or s < worst):
            worst = s

    recent = [v for v in _by_time(visits)
              if _seen(v) and parse_time(v["ts"]) >= since and (v.get("triage") in h["triages"] or v.get("dangerSigns"))]
    for v in recent:
        note(v.get("triage") if v.get("triage") in h["triages"] else "RED")  # a danger sign is at least RED
    if recent:
        # A RED with no sign ticked came from the count (a young infant's fast breathing, or slow breathing).
        newest = recent[-1]
        danger = bool(newest.get("dangerSigns")) or newest.get("triage") == "EMERGENCY"
        slow = any("slow" in r for r in newest.get("triageReasons") or [])
        what = "Danger sign" if danger else "Slow breathing" if slow else "Fast breathing"
        tri = newest.get("triage") if newest.get("triage") in h["triages"] else "RED"
        reasons.append(f"{what} {weekday(parse_time(newest['ts']))}, {tri}")

    open_refs = [r for r in referrals
                 if r.get("kind", "CASE") == "CASE" and r.get("status") in h["openReferralStatuses"]]
    for r in open_refs:
        note(r.get("triage") or "YELLOW")
    if any(r["status"] == "FOLLOW_UP_DUE" for r in open_refs):
        reasons.append("Follow-up due")
    elif open_refs:
        reasons.append("Referral open")

    last = person.get("lastTriage")
    if last in h["triages"]:
        note(last)
        if not reasons:
            reasons.append(f"Last check {last}")
    return reasons, worst


# ---------------------------------------------------------------- 4. uncertainty

def uncertainty(person: dict, visits: list[dict], now: datetime, carried_from: date | None = None) -> tuple[int, list[str]]:
    """A "Check:" reason and a point for each thing we don't know. It never lowers priority."""
    u = RULES["uncertainty"]
    reasons: list[str] = []
    ordered = _by_time(visits)
    seen = [v for v in ordered if _seen(v)]

    last_seen = [parse_time(v["ts"]) for v in seen] + [parse_time(person.get("lastVisitAt"))]
    last_seen = max((t for t in last_seen if t), default=None)
    if last_seen is None:
        reasons.append("Check: never visited")
    elif (days := (now - last_seen).days) >= u["notSeenDays"]:
        reasons.append(f"Check: not seen {days} days")

    if ordered and ordered[-1].get("outcome") == UNREACHABLE:
        reasons.append(f"Check: couldn't reach {weekday(parse_time(ordered[-1]['ts']))}")
    elif carried_from is not None:
        reasons.append(f"Check: on {DAYS[carried_from.weekday()]}'s list, not seen")

    if seen and seen[-1].get("quality") == "REFUSED":
        reasons.append("Check: reading refused")
    elif seen and seen[-1].get("verification") == "DISAGREED":
        reasons.append("Check: reading disputed")

    home = person.get("homeRisk") or {}
    if any(f not in home for f in u["homeRiskFields"]):
        reasons.append("Check: home details missing")
    if person.get("ageGroup") not in RULES["vulnerability"]["age"]["points"]:
        reasons.append("Check: age group missing")
    if _location(person) is None:
        reasons.append("Check: location missing")
    return u["points"] * len(reasons), reasons


# ---------------------------------------------------------------- one person

def assess(person: dict, visits: list[dict], referrals: list[dict], now: datetime,
           min_c: float | None, mult: float | None, carried_from: date | None = None) -> dict:
    """The four dimensions kept apart (row 20), the tier, and the score for tier 2."""
    v_points, factors = vulnerability(person)
    h_reasons, severity = health_now(person, visits, referrals, now)
    u_points, u_reasons = uncertainty(person, visits, now, carried_from)
    tier = 1 if severity is not None else 2
    score = None if tier == 1 else round(v_points * (mult if mult is not None else 1.0) + u_points, 1)
    return {
        "personId": person["personId"],
        "householdId": person.get("householdId"),
        "tier": tier,
        "score": score,
        "reasons": h_reasons + [f["name"] for f in factors if not f.get("age")] + u_reasons,
        "dimensions": {
            "environment": {"minC": min_c, "multiplier": mult},
            "vulnerability": {"points": v_points, "factors": [{"name": f["name"], "points": f["points"]} for f in factors]},
            "healthNow": {"tier1": tier == 1, "triage": TRIAGE_BY_SEVERITY.get(severity), "reasons": h_reasons},
            "uncertainty": {"points": u_points, "reasons": u_reasons},
        },
        "_severity": severity,
        "_at": _location(person),
    }


# ---------------------------------------------------------------- route

def _location(person: dict) -> tuple[float, float] | None:
    lat, lon = person.get("lat"), person.get("lon")
    ok = all(isinstance(x, (int, float)) and not isinstance(x, bool) for x in (lat, lon))
    return (float(lat), float(lon)) if ok else None


def centre(people: list[dict]) -> tuple[float, float] | None:
    """Where the route starts: the middle of the village's homes (Staff has no location)."""
    points = [p for p in (_location(x) for x in people) if p]
    if not points:
        return None
    return sum(p[0] for p in points) / len(points), sum(p[1] for p in points) / len(points)


def walk_minutes(a: tuple[float, float] | None, b: tuple[float, float] | None) -> float:
    """Straight-line distance at walking pace (row 26: an assumption the app labels)."""
    if a is None or b is None:
        return 0.0
    (lat1, lon1), (lat2, lon2) = a, b
    p1, p2 = math.radians(lat1), math.radians(lat2)
    h = math.sin((p2 - p1) / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lon2 - lon1) / 2) ** 2
    km = 2 * 6371.0 * math.asin(math.sqrt(h))
    return km / RULES["route"]["walkKmh"] * 60


def plan_route(candidates: list[dict], start: tuple[float, float] | None, budget_min: float) -> tuple[list[dict], list[dict], float, bool]:
    """Tier 1 always, first, by severity then nearest. Then tier 2: repeatedly the home with the
    highest score per minute of walking from where she is, while it fits her time (15 min a visit).
    Returns (route, not covered, minutes used, tier 1 alone overran her time)."""
    visit = RULES["route"]["visitMin"]
    pos, used, route = start, 0.0, []

    def leg(c: dict) -> float:
        return walk_minutes(pos, c["_at"])

    def go(c: dict) -> None:
        nonlocal pos, used
        w = leg(c)
        used += w + visit
        route.append({**c, "walkMin": round(w)})
        pos = c["_at"] or pos

    tier1 = [c for c in candidates if c["tier"] == 1]
    while tier1:
        nxt = min(tier1, key=lambda c: (c["_severity"], leg(c), c["personId"]))
        tier1.remove(nxt)
        go(nxt)
    overrun = used > budget_min

    rest = [c for c in candidates if c["tier"] == 2]
    while rest:
        fits = [c for c in rest if used + leg(c) + visit <= budget_min]
        if not fits:
            break
        nxt = min(fits, key=lambda c: (-c["score"] / max(leg(c), 1.0), leg(c), c["personId"]))
        rest.remove(nxt)
        go(nxt)
    uncovered = sorted(rest, key=lambda c: (-c["score"], c["personId"]))
    return route, uncovered, used, overrun


def _public(c: dict, order: int | None = None) -> dict:
    out = {k: v for k, v in c.items() if not k.startswith("_")}
    if order is not None:
        out["order"] = order
    return out


# ---------------------------------------------------------------- the list

def build(village: str, people: list[dict], visits_by_person: dict, referrals_by_person: dict,
          forecast: dict, budget_min: float, now: datetime,
          previous: dict | None = None, since: str | None = None) -> dict:
    """Tonight's list for one village, as stored in WatchLists. Status and attempts are not
    stored: view() works them out from Visits when the list is read (row 22).

    forecast: {"minC": float or None, ...label fields}; minC None means no forecast.
    previous: the last list, so its unseen homes carry over with a reason.
    since: when this date's list was first made; a re-run keeps it, so visits already made count.
    """
    min_c = forecast.get("minC")
    available = min_c is not None
    cold = is_cold(min_c)
    mult = multiplier(min_c)
    carried = carried_over(previous, visits_by_person) if previous else {}

    assessed = [assess(p, visits_by_person.get(p["personId"], []), referrals_by_person.get(p["personId"], []),
                       now, min_c, mult, carried.get(p["personId"])) for p in people]
    if not available:  # no forecast is not a warm night: tier 1 only, labelled
        candidates = [a for a in assessed if a["tier"] == 1]
    elif cold:
        candidates = assessed
    else:  # a warm night: no list
        candidates = []
    route, uncovered, used, overrun = plan_route(candidates, centre(people), budget_min)

    generated = _utc(now)
    return {
        "villageDate": f"{village}#{ist_date(now).isoformat()}",
        "village": village,
        "date": ist_date(now).isoformat(),
        "coldNight": cold,
        "forecastAvailable": available,
        "forecastMinC": min_c,
        "multiplier": mult,
        "forecast": {k: forecast.get(k) for k in FORECAST_FIELDS},
        "generatedAt": generated,
        "since": since or generated,
        "rulesVersion": RULES["version"],
        "route": {
            "budgetMin": budget_min,
            "usedMin": round(used),
            "visitMin": RULES["route"]["visitMin"],
            "walkKmh": RULES["route"]["walkKmh"],
            "start": "village centre",
            "tier1Overrun": overrun,
        },
        "items": [_public(c, n) for n, c in enumerate(route, 1)],
        "uncovered": [_public(c) for c in uncovered],
    }


# ---------------------------------------------------------------- status (row 22)

def home_status(visits: list[dict], since: str | None) -> dict:
    """From the visits since the list was made: the newest decides. Seen means seen, not safe:
    the triage says how they are."""
    t0 = parse_time(since)
    mine = [v for v in _by_time(visits) if t0 is None or parse_time(v["ts"]) >= t0]
    attempts = sum(1 for v in mine if v.get("outcome") == UNREACHABLE)
    if not mine:
        return {"status": UNVERIFIED, "attempts": 0}
    newest = mine[-1]
    if _seen(newest):
        return {"status": VERIFIED, "attempts": attempts, "triage": newest.get("triage"), "visitId": newest.get("visitId")}
    return {"status": UNREACHABLE, "attempts": attempts}


def carried_over(previous: dict, visits_by_person: dict) -> dict[str, date]:
    """Homes on the last list that are still UNVERIFIED or UNREACHABLE carry over with a reason."""
    prev_date = date.fromisoformat(previous["date"])
    since = previous.get("since") or previous.get("generatedAt")
    return {i["personId"]: prev_date for i in previous.get("items", [])
            if home_status(visits_by_person.get(i["personId"], []), since)["status"] != VERIFIED}


def view(stored: dict, visits_by_person: dict, now: datetime) -> dict:
    """The stored list with each home's status, attempts and the "unreached, high risk" flag."""
    esc = RULES["escalation"]
    since = stored.get("since") or stored.get("generatedAt")
    noon = datetime.combine(date.fromisoformat(stored["date"]) + timedelta(days=1), time(esc["unverifiedByHourIst"]), IST)
    items = []
    for item in stored.get("items", []):
        st = home_status(visits_by_person.get(item["personId"], []), since)
        high = (item["tier"] == 1 and st["status"] != VERIFIED
                and (st["attempts"] >= esc["tier1Attempts"] or now >= noon))
        items.append({**item, **st, "unreachedHighRisk": high})
    forecast = dict(stored.get("forecast") or {})
    fetched = parse_time(forecast.get("fetchedAt"))
    forecast["stale"] = fetched is not None and now - fetched > timedelta(hours=STALE_FORECAST_H)
    return {**stored, "forecast": forecast, "items": items}


# ---------------------------------------------------------------- WhatsApp

def homes_line(items: list[dict], first_names: dict[str, str]) -> str:
    """kavach_watchlist {{2}}: the homes in visiting order, first name and household code only."""
    most = RULES["whatsapp"]["maxHomes"]
    parts = [f"{i['order']}. {first_names.get(i['personId']) or i['personId']} ({i.get('householdId') or '-'})"
             for i in items[:most]]
    if len(items) > most:
        parts.append(f"+{len(items) - most}")
    return ", ".join(parts)
