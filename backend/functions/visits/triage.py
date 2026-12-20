"""Triage from the shared rules file (triage_rules.json). Pure: no AWS, no I/O after load.

Order, first match wins (SPEC-TRIAGE-DRAFT §3.2):
  EMERGENCY  any emergency sign
  RED        any danger sign for the age band; or an infant with fast breathing;
             or a child/infant above 70/min; or very slow breathing for age
  YELLOW     fast breathing for age, or slow breathing in a child, no danger sign
  GREEN      otherwise
Danger signs always override the count. A count alone never gives EMERGENCY.

A visit is never refused because of its signs (PR #6 review): a sign from another age band, or
one this rules file doesn't know (an older or newer app build), still counts as at least RED.
The phone's copy of the person's age group can be stale; losing a ticked danger sign is worse.
"""
import json
from pathlib import Path

RULES = json.loads((Path(__file__).parent / "triage_rules.json").read_text(encoding="utf-8"))

AGE_GROUPS = RULES["ageGroups"]
EMERGENCY_IDS = {s["id"] for s in RULES["emergencySigns"]["signs"]}
DANGER_IDS = {band: {s["id"] for s in g["signs"]} for band, g in RULES["dangerSigns"].items()}


class TriageError(ValueError):
    """Input the rules can't judge: an unknown age group (server data, so a real bug)."""


def band_of(age_group: str) -> str:
    try:
        return AGE_GROUPS[age_group]["band"]
    except KeyError:
        raise TriageError(f"unknown ageGroup {age_group!r}") from None


def valid_signs(age_group: str) -> set[str]:
    """Every sign id the ASHA may tick for this age group."""
    return EMERGENCY_IDS | DANGER_IDS[band_of(age_group)]


def unexpected_signs(age_group: str, signs: list[str]) -> list[str]:
    """Signs not on this age group's checklist: still counted as danger signs, but worth logging."""
    valid = valid_signs(age_group)
    return [s for s in dict.fromkeys(signs) if s not in valid]


SEVERITY = ("GREEN", "YELLOW", "RED", "EMERGENCY")


def triage_counts(age_group: str, counts: list[float], signs: list[str]) -> tuple[float | None, str, list[str]]:
    """Returns (count, triage, reasons) for a visit with a camera count, a hand count, both or
    neither. The count that gives the worse triage is used, so a slow hand count isn't hidden by a
    higher camera count; if they agree, the one with more reasons, then the higher."""
    results = [(c, *triage(age_group, c, signs)) for c in sorted(counts, reverse=True) or [None]]
    return max(results, key=lambda r: (SEVERITY.index(r[1]), len(r[2])))  # the first of equals


def triage(age_group: str, bpm: float | None, signs: list[str]) -> tuple[str, list[str]]:
    """Returns (triage, reasons). `bpm` is one count, or None when no count was taken
    (two counts: triage_counts). Reasons are sign ids and rule names, no PII.
    Raises TriageError only for an unknown age group."""
    band = band_of(age_group)
    signs = list(dict.fromkeys(signs))  # de-duplicate, keep order

    emergency = [s for s in signs if s in EMERGENCY_IDS]
    if emergency:
        return "EMERGENCY", [f"sign:{s}" for s in emergency]

    # Every other sign is a danger sign: this band's, another band's, or one we don't know.
    danger = [s for s in signs if s not in EMERGENCY_IDS]
    group = AGE_GROUPS[age_group]
    fast = bpm is not None and bpm >= group["fastBpm"]
    reasons = [f"sign:{s}" for s in danger]
    if fast and band in RULES["fastIsRed"]["bands"]:
        reasons.append("rule:infant_fast_breathing")
    vf = RULES["veryFastRed"]
    if bpm is not None and band in vf["bands"] and bpm > vf["aboveBpm"]:
        reasons.append("rule:very_fast_breathing")
    if bpm is not None and bpm <= group["verySlowBpm"]:
        reasons.append("rule:very_slow_breathing")
    if reasons:
        return "RED", reasons

    if fast:
        return "YELLOW", ["rule:fast_for_age"]
    if bpm is not None and bpm <= group.get("slowBpm", 0):
        return "YELLOW", ["rule:slow_for_age"]
    return "GREEN", []
