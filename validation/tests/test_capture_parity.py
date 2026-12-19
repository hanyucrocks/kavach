"""The phone's motion code must match extract.py step for step.

frontend/src/asha/capture/motion.ts is a port of extract.py. These tests run both on the
same inputs, so a number seen in the validation study is the number a phone produces.
Skipped when Node 23.6+ isn't installed (it runs the TypeScript file directly).
"""
import json
import re
import shutil
import subprocess
from pathlib import Path

import cv2
import numpy as np
import pytest

import extract

SCRIPT = Path(__file__).resolve().parents[1] / "capture_parity.mjs"


def _node_ok() -> bool:
    node = shutil.which("node")
    if not node:
        return False
    m = re.match(r"v(\d+)\.(\d+)", subprocess.run([node, "--version"], capture_output=True, text=True).stdout)
    return bool(m) and (int(m[1]), int(m[2])) >= (23, 6)


pytestmark = pytest.mark.skipif(not _node_ok(), reason="needs Node 23.6+ to run motion.ts")


def phone(payload: dict) -> dict:
    run = subprocess.run(["node", str(SCRIPT)], input=json.dumps(payload), capture_output=True, text=True)
    assert run.returncode == 0, run.stderr
    return json.loads(run.stdout)


def texture(y, seed):
    rng = np.random.default_rng(seed)
    waves = [(7.3, 1.0), (13.1, 0.8), (23.7, 0.6), (41.0, 0.5)]
    return sum(a * np.sin(2 * np.pi * y / lam + rng.uniform(0, 6.3)) for lam, a in waves)


def test_grey_levels_match_opencv():
    rgb = np.random.default_rng(0).integers(0, 256, size=(40, 50, 3), dtype=np.uint8)
    expected = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY).astype(np.float32).ravel()
    rgba = np.concatenate([rgb, np.full((40, 50, 1), 255, np.uint8)], axis=2).ravel()
    got = np.asarray(phone({"gray": {"rgba": rgba.tolist()}})["gray"])
    assert np.array_equal(got, expected)


def textured(y):
    return 128 + 30 * texture(y, seed=3)


def wall(y):  # a smooth light falloff with a faint grain: where the old dot-product score walked
    return 60 + 120 * (np.exp(y / 45) - 1) / (np.exp(96 / 45) - 1) + 0.3 * texture(y, seed=2)


@pytest.mark.parametrize("scene", [textured, wall])
def test_tracker_positions_match(scene):
    # A box breathing 2.5 px at 30/min, plus a slow drift that forces re-keying.
    fps, w, h = 30.0, 40, 96
    y = np.arange(h, dtype=float)[:, None]
    noise = np.random.default_rng(4)
    crops, expected, tracker = [], [], None
    for i in range(240):
        t = i / fps
        move = 2.5 * np.sin(2 * np.pi * 0.5 * t) + 0.08 * i
        crop = scene(y - move) * np.ones((1, w)) + noise.normal(0, 1.0, (h, w))
        crop = np.round(crop).astype(np.float32)  # the phone's grey levels are whole numbers, as OpenCV's are
        p = extract.row_profile(crop, (0, 0, w, h))
        tracker = tracker or extract.Tracker(p)
        expected.append(tracker.update(p))
        crops.append(crop.ravel().tolist())

    got = np.asarray(phone({"track": {"w": w, "h": h, "crops": crops}})["track"])
    assert np.max(np.abs(got - np.asarray(expected))) < 1e-3
    assert np.ptp(expected) > 2 * extract.REKEY_PX, "the test should exercise re-keying"


@pytest.mark.parametrize("jitter", [True, False])
def test_resample_and_trim_match(jitter):
    rng = np.random.default_rng(1)
    n = 600
    if jitter:  # real phone timestamps: uneven but increasing
        times = np.cumsum(rng.uniform(0.025, 0.042, n))
    else:  # repeated timestamps: falls back to the nominal rate
        times = np.repeat(np.arange(n // 2) / 15.0, 2)
    tum, bg = rng.standard_normal(n), 0.1 * rng.standard_normal(n)

    fps, sig, back = extract.finish_signal(times, tum, bg, 30.0, 2.0, 1.0)
    got = phone({"finish": {"times": times.tolist(), "tum": tum.tolist(), "bg": bg.tolist(), "nominal": 30.0, "trimStart": 2.0, "trimEnd": 1.0}})["finish"]
    assert abs(got["fps"] - fps) < 1e-9
    assert np.allclose(got["signal"], sig, atol=1e-9) and np.allclose(got["background"], back, atol=1e-9)
