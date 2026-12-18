"""Seed the demo village: 30 households, the people Kavach tracks in them, and 3 staff.

Every record is simulated and carries demo=true. Names are invented. No real person,
place or phone number is in this file (PLAN-CHANGES row 15).

Staff WhatsApp numbers are read from the environment at seed time, never stored here:
    SEED_WA_ASHA, SEED_WA_CHO, SEED_WA_BLOCK  (E.164 digits, e.g. 9198xxxxxxxx; optional)

Run (idempotent: re-running overwrites the same ids):
    AWS_PROFILE=kavach uv run --with boto3 backend/seed/seed_demo.py --stack kavach-dev
    ... --dry-run   prints a summary and writes nothing
"""
import argparse
import json
import os
import random
from datetime import datetime, timedelta, timezone
from decimal import Decimal

VILLAGE = "DEMO-RAMPUR"
VILLAGE_NAME = "Rampur (demo village)"
CENTRE = (26.8500, 80.9500)  # an arbitrary point; houses scatter about 1 km around it
RECORDED = "2026-12-17T02:30:00+00:00"  # 08:00 IST; every stored time is UTC

STAFF = [
    {"staffId": "S-ASHA-01", "role": "ASHA", "name": "Meena", "village": VILLAGE, "env": "SEED_WA_ASHA", "availableMin": 180},
    {"staffId": "S-CHO-01", "role": "CHO", "name": "Anjali (CHO)", "village": VILLAGE, "env": "SEED_WA_CHO"},
    {"staffId": "S-BLOCK-01", "role": "BLOCK", "name": "Block officer", "block": "DEMO-BLOCK", "env": "SEED_WA_BLOCK"},
]

# The people the screens and the plan's examples already show (frontend/src/lib/demo.ts, plan §7).
FIXED = [
    # lastTriage RED puts her in tier 1 before any visit (E2E step 2; watchlistFn reads it).
    {"personId": "P-001", "householdId": "H-07", "firstName": "Baby of Sunita", "ageGroup": "lt2m", "conditions": [],
     "lastTriage": "RED"},
    {"personId": "P-002", "householdId": "H-12", "firstName": "Ramdeen", "ageGroup": "75plus", "conditions": ["copd"], "livesAlone": True},
    {"personId": "P-003", "householdId": "H-15", "firstName": "Kamla Devi", "ageGroup": "75plus", "conditions": ["heart_disease"], "lastVisitDaysAgo": 9},
    {"personId": "P-004", "householdId": "H-03", "firstName": "Guddu", "ageGroup": "1to5y", "conditions": []},
]

CHILD_NAMES = ["Aarav", "Pinki", "Sonu", "Chhotu", "Muskan", "Golu", "Anjali", "Bablu", "Rani", "Monu", "Khushi", "Raju"]
ELDER_NAMES = ["Shanti Devi", "Ram Prasad", "Sita Devi", "Bhola Nath", "Kaushalya", "Har Prasad", "Phoolmati", "Jagdish", "Savitri", "Munna Lal", "Gyanvati", "Ramesh"]
AGE_GROUPS_CHILD = ["lt2m", "2to12m", "2to12m", "1to5y", "1to5y", "1to5y"]
AGE_GROUPS_ELDER = ["60to74y", "60to74y", "75plus"]


def _home_risk(rng: random.Random) -> dict:
    """PLAN-UPDATE §10 shape (proposed): shelter, bedding, heating, exposure, caregiver."""
    return {
        "shelter": rng.choices(["pucca", "kutcha", "temporary"], [5, 4, 1])[0],
        "warmBedding": rng.random() > 0.3,
        "heating": rng.choices(["none", "safe", "unsafe"], [3, 3, 4])[0],
        "outdoorExposure": rng.random() < 0.25,
        "caregiver": rng.random() > 0.2,
        "recordedAt": RECORDED,
    }


def build(seed: int = 17) -> tuple[list[dict], list[dict]]:
    rng = random.Random(seed)
    now = datetime.now(timezone.utc)
    homes = {}
    for h in range(1, 31):
        hid = f"H-{h:02d}"
        homes[hid] = {
            "lat": round(CENTRE[0] + rng.uniform(-0.009, 0.009), 5),
            "lon": round(CENTRE[1] + rng.uniform(-0.009, 0.009), 5),
            "homeRisk": _home_risk(rng),
        }
    homes["H-12"]["homeRisk"].update(caregiver=False, heating="unsafe")  # Ramdeen lives alone

    people = [dict(p) for p in FIXED]
    used = {p["householdId"] for p in FIXED}
    n = len(people)
    for hid in homes:
        tracked = [] if hid in used else [rng.choice(["child", "elder", "elder"])]
        if hid not in used and rng.random() < 0.35:
            tracked.append("child" if tracked[0] == "elder" else "elder")
        for kind in tracked:
            n += 1
            elder = kind == "elder"
            conditions = []
            if elder and rng.random() < 0.3:
                conditions.append("copd")
            if elder and rng.random() < 0.2:
                conditions.append("heart_disease")
            if not elder and rng.random() < 0.1:
                conditions.append("asthma")
            people.append({
                "personId": f"P-{n:03d}",
                "householdId": hid,
                "firstName": rng.choice(ELDER_NAMES if elder else CHILD_NAMES),
                "ageGroup": rng.choice(AGE_GROUPS_ELDER if elder else AGE_GROUPS_CHILD),
                "conditions": conditions,
                "livesAlone": elder and rng.random() < 0.15,
                "lastVisitDaysAgo": rng.choice([1, 3, 5, 8, 12, 20]),
            })

    out = []
    for p in people:
        days = p.pop("lastVisitDaysAgo", 2)
        home = homes[p["householdId"]]
        out.append({
            "livesAlone": False,
            **p,
            "village": VILLAGE,
            "villageName": VILLAGE_NAME,
            "lat": home["lat"],
            "lon": home["lon"],
            "homeRisk": home["homeRisk"],
            "lastVisitAt": (now - timedelta(days=days)).isoformat(timespec="seconds"),
            "demo": True,
        })

    staff = []
    for s in STAFF:
        s = dict(s)
        phone = os.environ.get(s.pop("env"), "").strip().lstrip("+")
        staff.append({**s, "waPhone": phone, "state": "Uttar Pradesh", "demo": True})
    return out, staff


def _tables(stack: str, session) -> dict:
    cfn = session.client("cloudformation")
    res = cfn.describe_stack_resources(StackName=stack)["StackResources"]
    return {r["LogicalResourceId"]: r["PhysicalResourceId"] for r in res if r["ResourceType"] == "AWS::DynamoDB::Table"}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--stack", default="kavach-dev")
    ap.add_argument("--region", default="ap-southeast-2")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    people, staff = build()
    kinds = {}
    for p in people:
        kinds[p["ageGroup"]] = kinds.get(p["ageGroup"], 0) + 1
    print(f"{len({p['householdId'] for p in people})} households, {len(people)} people {kinds}, {len(staff)} staff")
    print("staff with a WhatsApp number:", [s["staffId"] for s in staff if s["waPhone"]] or "none")
    if args.dry_run:
        print(json.dumps(people[:2], indent=2, ensure_ascii=False))
        return

    import boto3
    session = boto3.Session(region_name=args.region)
    tables = _tables(args.stack, session)
    ddb = session.resource("dynamodb")
    for name, items in (("PeopleTable", people), ("StaffTable", staff)):
        with ddb.Table(tables[name]).batch_writer() as w:
            for item in items:
                w.put_item(Item=json.loads(json.dumps(item), parse_float=Decimal))
        print(f"wrote {len(items)} items to {name}")


if __name__ == "__main__":
    main()
