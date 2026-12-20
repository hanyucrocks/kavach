"""visitsFn: triage rules (SPEC-TRIAGE-DRAFT) and POST /visits body checks. No AWS calls.

Run:  uv run --with pytest --with boto3 pytest backend/tests -q
"""
import os
import sys
from pathlib import Path

import pytest

os.environ.setdefault("AWS_DEFAULT_REGION", "ap-southeast-2")
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "functions" / "visits"))

import app  # noqa: E402
import triage as t  # noqa: E402


# ------------------------------------------------------------------ triage

@pytest.mark.parametrize("age,bpm,expected", [
    ("lt2m", 59, "GREEN"),
    ("lt2m", 60, "RED"),        # safety fix: young infant + fast breathing is RED
    ("2to12m", 49, "GREEN"),
    ("2to12m", 50, "YELLOW"),
    ("1to5y", 40, "YELLOW"),
    ("1to5y", 70, "YELLOW"),
    ("1to5y", 71, "RED"),       # over 70/min
    ("60to74y", 29, "GREEN"),
    ("60to74y", 30, "YELLOW"),  # CRB-65
    ("75plus", 80, "YELLOW"),   # the over-70 rule is for children only
    ("1to5y", None, "GREEN"),   # no count, no sign
    ("lt2m", 30, "RED"),        # slow: IMNCI newborn danger sign, 30 or fewer
    ("lt2m", 31, "GREEN"),
    ("2to12m", 9, "RED"),       # NHS PEWS: the top score below 10
    ("2to12m", 10, "YELLOW"),
    ("2to12m", 19, "YELLOW"),   # and a scored band below 20
    ("2to12m", 20, "GREEN"),
    ("1to5y", 9, "RED"),
    ("1to5y", 19, "YELLOW"),
    ("1to5y", 20, "GREEN"),
    ("60to74y", 8, "RED"),      # NEWS2 red score: 8 or fewer
    ("60to74y", 9, "GREEN"),
    ("75plus", 8, "RED"),
])
def test_count_rules(age, bpm, expected):
    assert t.triage(age, bpm, [])[0] == expected


def test_slow_breathing_reasons():
    assert t.triage("75plus", 8, []) == ("RED", ["rule:very_slow_breathing"])
    assert t.triage("1to5y", 15, []) == ("YELLOW", ["rule:slow_for_age"])
    assert t.triage("75plus", 8, ["confusion"]) == ("RED", ["sign:confusion", "rule:very_slow_breathing"])


def test_the_worse_of_two_counts_sets_the_triage():
    """The higher count alone would hide a slow one: camera 16, hand 8 used to be GREEN."""
    assert t.triage_counts("75plus", [16, 8], []) == (8, "RED", ["rule:very_slow_breathing"])
    assert t.triage_counts("75plus", [34, 20], []) == (34, "YELLOW", ["rule:fast_for_age"])
    assert t.triage_counts("75plus", [18, 16], []) == (18, "GREEN", [])  # a tie keeps the higher count
    assert t.triage_counts("75plus", [16, 8], ["confusion"])[0] == 8  # the count that adds a reason
    assert t.triage_counts("75plus", [], []) == (None, "GREEN", [])


def test_danger_sign_overrides_normal_count():
    tri, reasons = t.triage("1to5y", 25, ["chest_indrawing"])
    assert tri == "RED" and reasons == ["sign:chest_indrawing"]


def test_any_danger_sign_is_at_least_red_for_every_band():
    for age, sign in (("lt2m", "cannot_feed"), ("2to12m", "stridor"), ("75plus", "exhausted")):
        assert t.triage(age, None, [sign])[0] == "RED"


def test_emergency_sign_wins_over_everything():
    tri, reasons = t.triage("75plus", 18, ["shivering", "blue_lips"])
    assert tri == "EMERGENCY" and reasons == ["sign:blue_lips"]


def test_count_alone_never_gives_emergency():
    assert t.triage("lt2m", 140, [])[0] == "RED"


def test_sign_from_another_band_is_at_least_red():
    # PR #6 review: a stale ageGroup on the phone must never lose a ticked danger sign.
    assert t.triage("1to5y", 30, ["shivering"]) == ("RED", ["sign:shivering"])
    assert t.unexpected_signs("1to5y", ["shivering", "chest_indrawing"]) == ["shivering"]


def test_unknown_sign_is_at_least_red():
    # A sign this rules file doesn't know (an older or newer app build) still counts.
    assert t.triage("75plus", 12, ["new_sign_v2"]) == ("RED", ["sign:new_sign_v2"])


def test_emergency_sign_from_any_band_is_still_emergency():
    assert t.triage("2to12m", None, ["shivering", "cannot_wake"])[0] == "EMERGENCY"


def test_unknown_age_group_is_rejected():
    with pytest.raises(t.TriageError):
        t.triage("adult", 20, [])


def test_rules_file_matches_the_draft_ids():
    assert set(t.AGE_GROUPS) == {"lt2m", "2to12m", "1to5y", "60to74y", "75plus"}
    assert len(t.EMERGENCY_IDS) == 6
    assert {k: len(v) for k, v in t.DANGER_IDS.items()} == {"infant": 6, "child": 7, "elder": 7}


# ------------------------------------------------------------------ body checks

CAMERA = {
    "method": "camera", "breathsPerMin": 55, "confidence": 0.8, "estimates": {"fft": 55, "peaks": 54},
    "consentAt": "2026-12-18T09:00:00+05:30", "quality": "PASS", "refusals": ["phone_moving"],
    "verification": "UNVERIFIED", "algoVersion": "camera-v1",
}


def body(**over):
    b = {"visitId": "V-0a1b2c3d", "personId": "P-001", "ashaId": "S-ASHA-01",
         "ts": "2026-12-18T09:01:00+05:30", "outcome": "SEEN", "dangerSigns": [], "measurement": CAMERA}
    b.update(over)
    return b


def test_capture_outcome_maps_straight_onto_the_visit():
    v = app.validate_visit(body())
    assert v["method"] == "camera" and v["quality"] == "PASS" and v["refusals"] == ["phone_moving"]
    assert v["consentAt"] and v["algoVersion"] == "camera-v1"


def test_manual_outcome_without_camera():
    m = {"method": "tap", "breathsPerMin": 44, "quality": "NOT_USED", "refusals": [], "verification": "MANUAL"}
    assert app.validate_visit(body(measurement=m))["verification"] == "MANUAL"


def test_no_measurement_is_allowed():
    v = app.validate_visit(body(measurement=None, dangerSigns=["blue_lips"]))
    assert "method" not in v


def test_unreachable_needs_attempt_note():
    with pytest.raises(app.BadRequest):
        app.validate_visit(body(outcome="UNREACHABLE"))
    v = app.validate_visit(body(outcome="UNREACHABLE", attemptNote="nobody_home", caregiverAsked=True))
    assert v["caregiverAsked"] is True and "dangerSigns" not in v


def test_times_are_stored_in_utc():
    # PR #6 review: mixed offsets compared as strings let an older visit win.
    assert app.validate_visit(body(ts="2026-12-18T07:00:00+05:30"))["ts"] == "2026-12-18T01:30:00+00:00"
    assert app.validate_visit(body(ts="2026-12-18T01:30:00Z"))["ts"] == "2026-12-18T01:30:00+00:00"


@pytest.mark.parametrize("over", [
    {"visitId": "123"},
    {"ts": "yesterday"},
    {"ts": "2026-12-18T07:00:00"},                            # no offset
    {"outcome": "MAYBE"},
    {"measurement": {**CAMERA, "consentAt": None}},           # camera without consent
    {"measurement": {**CAMERA, "breathsPerMin": 0}},
    {"measurement": {**CAMERA, "breathsPerMin": True}},
    {"measurement": {**CAMERA, "refusals": ["blurry"]}},
    {"measurement": {**CAMERA, "verification": "MAYBE"}},
    {"dangerSigns": "chest_indrawing"},
])
def test_bad_bodies_are_rejected(over):
    with pytest.raises(app.BadRequest):
        app.validate_visit(body(**over))


def test_unknown_route_is_404():
    assert app.handler({"routeKey": "GET /nope"}, None)["statusCode"] == 404


def test_bad_json_is_400_without_echoing_the_body(capsys):
    r = app.handler({"routeKey": "POST /visits", "body": "{not json, Ramdeen 98xxxxxxxx"}, None)
    assert r["statusCode"] == 400
    assert "Ramdeen" not in capsys.readouterr().out
