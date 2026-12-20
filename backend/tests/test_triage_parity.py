"""The app's offline triage must give the same answer as visitsFn's, sign for sign.

Generates cases with triage.py (random plus every threshold edge) and runs them through the
TypeScript mirror (frontend/src/lib/triage-core.ts) in Node. Skipped if Node isn't installed.
"""
import json
import random
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend" / "functions" / "visits"))

import triage as t  # noqa: E402

ALL_SIGNS = t.EMERGENCY_IDS | set().union(*t.DANGER_IDS.values())


def _cases():
    rng = random.Random(7)
    out = []
    for _ in range(3000):
        ag = rng.choice(list(t.AGE_GROUPS))
        # Mostly this band's signs, sometimes another band's or an unknown one (never refused).
        pool = sorted(t.valid_signs(ag)) * 4 + sorted(ALL_SIGNS) + ["future_sign"]
        signs = list(dict.fromkeys(rng.sample(pool, rng.choice([0, 0, 0, 1, 1, 2, 3]))))
        # No count, one count, or a camera count and a hand count.
        out.append((ag, [rng.randint(1, 150) for _ in range(rng.choice([0, 1, 1, 2]))], signs))
    for ag, g in t.AGE_GROUPS.items():
        edges = [g["fastBpm"], g["verySlowBpm"], *([g["slowBpm"]] if "slowBpm" in g else []), 70]
        for bpm in edges:
            out += [(ag, [bpm + d], []) for d in (-1, 0, 1)] + [(ag, [bpm, 25], []), (ag, [25, bpm], [])]
        out.append((ag, [], []))
    return [{"ageGroup": ag, "counts": counts, "signs": s,
             **dict(zip(("count", "triage", "reasons"), t.triage_counts(ag, counts, s)))}
            for ag, counts, s in out]


@pytest.mark.skipif(shutil.which("node") is None, reason="node not installed")
def test_app_triage_matches_server(tmp_path):
    cases = tmp_path / "cases.json"
    cases.write_text(json.dumps(_cases()))
    run = subprocess.run(["node", str(ROOT / "frontend" / "scripts" / "triage-parity.mts"), str(cases)],
                         capture_output=True, text=True, timeout=60)
    assert run.returncode == 0, run.stdout + run.stderr
