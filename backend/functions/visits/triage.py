"""Triage from the shared rules file (triage_rules.json). Pure: no AWS, no I/O after load.

Order, first match wins (SPEC-TRIAGE-DRAFT §3.2):
  EMERGENCY  any emergency sign
  RED        any danger sign for the age band; or an infant with fast breathing;
             or a child/infant above 70/min
  YELLOW     fast breathing for age, no danger sign
  GREEN      otherwise
Danger signs always override the count. A count alone never gives EMERGENCY.
"""
import json
from pathlib import Path

RULES = json.loads((Path(__file__).parent / "triage_rules.json").read_text(encoding="utf-8"))

AGE_GROUPS = RULES["ageGroups"]
EMERGENCY_IDS = {s["id"] for s in RULES["emergencySigns"]["signs"]}
DANGER_IDS = {band: {s["id"] for s in g["signs"]} for band, g in RULES["dangerSigns"].items()}


class TriageError(ValueError):
    """Input the rules can't judge: unknown age group or a sign that doesn't apply."""


def band_of(age_group: str) -> str:
    try:
        return AGE_GROUPS[age_group]["band"]
    except KeyError:
        raise TriageError(f"unknown ageGroup {age_group!r}") from None


def valid_signs(age_group: str) -> set[str]:
    """Every sign id the ASHA may tick for this age group."""
    return EMERGENCY_IDS | DANGER_IDS[band_of(age_group)]


def triage(age_group: str, bpm: float | None, signs: list[str]) -> tuple[str, list[str]]:
    """Returns (triage, reasons). `bpm` is the count for triage (higher of camera and hand
    counts), or None when no count was taken. Reasons are sign ids and rule names, no PII."""
    band = band_of(age_group)
    signs = list(dict.fromkeys(signs))  # de-duplicate, keep order
    unknown = [s for s in signs if s not in valid_signs(age_group)]
    if unknown:
        raise TriageError(f"signs not valid for {age_group}: {unknown}")

    emergency = [s for s in signs if s in EMERGENCY_IDS]
    if emergency:
        return "EMERGENCY", [f"sign:{s}" for s in emergency]

    danger = [s for s in signs if s in DANGER_IDS[band]]
    fast = bpm is not None and bpm >= AGE_GROUPS[age_group]["fastBpm"]
    reasons = [f"sign:{s}" for s in danger]
    if fast and band in RULES["fastIsRed"]["bands"]:
        reasons.append("rule:infant_fast_breathing")
    vf = RULES["veryFastRed"]
    if bpm is not None and band in vf["bands"] and bpm > vf["aboveBpm"]:
        reasons.append("rule:very_fast_breathing")
    if reasons:
        return "RED", reasons

    if fast:
        return "YELLOW", ["rule:fast_for_age"]
    return "GREEN", []
