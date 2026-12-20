import json
from pathlib import Path

import numpy as np
import pytest

import breath
from synth import FPS, breathing, shaped


@pytest.mark.parametrize("bpm", [15, 25, 35, 45, 60, 80])
def test_counts_clean_breathing_within_1(bpm):
    sig, bg = breathing(bpm)
    r = breath.count(sig, bg, FPS)
    assert r.ok, r.metrics
    assert abs(r.breaths_per_min - bpm) <= 1
    assert abs(r.fft_bpm - bpm) <= 1 and abs(r.peaks_bpm - bpm) <= 1
    assert 0 < r.confidence <= 1


def test_ignores_drift_and_noise():
    sig, bg = breathing(30, noise=0.4, drift=8.0, seed=1)
    r = breath.count(sig, bg, FPS)
    assert r.ok, r.metrics
    assert abs(r.breaths_per_min - 30) <= 1


def test_odd_fps_and_45_seconds():
    t = np.arange(int(45 * 24.7)) / 24.7
    sig = np.sin(2 * np.pi * 40 / 60 * t)
    r = breath.count(sig, np.zeros_like(sig), 24.7)
    assert r.ok and abs(r.breaths_per_min - 40) <= 1


def test_shaking_background_is_phone_moving():
    sig, _ = breathing(30)
    t = np.arange(sig.size) / FPS
    bg = 1.0 * np.sin(2 * np.pi * 40 / 60 * t)
    r = breath.count(sig, bg, FPS)
    assert not r.ok and r.reason == "phone_moving"


def test_noise_only_is_weak_signal():
    rng = np.random.default_rng(2)
    sig = rng.standard_normal(int(60 * FPS))
    r = breath.count(sig, 0.05 * rng.standard_normal(sig.size), FPS)
    assert not r.ok and r.reason == "weak_signal"


def test_flat_signal_is_weak_signal():
    sig = np.zeros(int(60 * FPS))
    r = breath.count(sig, sig, FPS)
    assert not r.ok and r.reason == "weak_signal"


def test_rate_change_between_halves_is_person_moving():
    a, bg = breathing(20, seconds=30, seed=3)
    b, _ = breathing(40, seconds=30, seed=4)
    r = breath.count(np.concatenate([a, b]), np.concatenate([bg, bg]), FPS)
    assert not r.ok and r.reason == "person_moving"


def test_too_short_is_weak_signal():
    sig, bg = breathing(30, seconds=10)
    r = breath.count(sig, bg, FPS)
    assert not r.ok and r.reason == "weak_signal"


@pytest.mark.parametrize("bpm", [4, 5, 6, 7, 8, 9, 10])
@pytest.mark.parametrize("second,third", [(0.0, 0.0), (0.3, 0.1), (0.5, 0.2), (0.8, 0.4)])
def test_slow_breathing_is_never_counted_as_a_multiple(bpm, second, third):
    """Below the 12/min band, a real breath's shape (a quick rise, then a pause) leaves its harmonics
    in the band: 8/min used to be counted as 16, a normal rate, with high confidence."""
    sig, bg = shaped(bpm, second, third)
    r = breath.count(sig, bg, FPS)
    assert not r.ok, (r.breaths_per_min, r.metrics)


@pytest.mark.parametrize("bpm", [4, 6, 8, 10])
def test_slow_pulses_with_a_pause_are_refused(bpm):
    t = np.arange(int(60 * FPS)) / FPS
    phase = (t * bpm / 60) % 1
    sig = np.where(phase < 0.4, np.sin(np.pi * phase / 0.4), 0.0) + 0.05 * np.random.default_rng(5).standard_normal(t.size)
    r = breath.count(sig, np.zeros_like(sig), FPS)
    assert not r.ok, (r.breaths_per_min, r.metrics)


@pytest.mark.parametrize("bpm", [14, 16, 20, 30, 45, 60, 70])
@pytest.mark.parametrize("second,third", [(0.3, 0.1), (0.5, 0.2)])
def test_the_slow_check_keeps_shaped_breathing_in_the_band(bpm, second, third):
    sig, bg = shaped(bpm, second, third)
    sig = sig + 8.0 * np.arange(sig.size) / sig.size  # a slow lean of the phone isn't slow breathing
    r = breath.count(sig, bg, FPS)
    assert r.ok and abs(r.breaths_per_min - bpm) <= 1, r.metrics


SET1 = sorted((Path(__file__).resolve().parents[1] / "signals").glob("p*.json"))


@pytest.mark.parametrize("path", SET1, ids=lambda p: p.stem)
def test_set_1_results_do_not_change(path):
    """The README's numbers come from these readings: the slow check must not move any of them."""
    d = json.loads(path.read_text())
    r = breath.count(d["signal"], d["background"], d["fps"])
    assert (r.breaths_per_min if r.ok else r.reason) == SET1_RESULTS[path.stem]


SET1_RESULTS = {
    "p132138_20": 20, "p133008_25": 25, "p133856_16": 15, "p134333_30": 30, "p135005_12": 13,
    "p135359_35": "person_moving", "p135719_35": "phone_moving", "p135931_35": "person_moving",
    "p140904_35": "person_moving", "p141227_40": 40, "p141529_45": 44, "p142314_25": "phone_moving",
    "p142836_35": 34,
}


def test_rejects_mismatched_arrays():
    with pytest.raises(ValueError):
        breath.count([0.0] * 100, [0.0] * 99, FPS)


@pytest.mark.parametrize(
    "bpm,age,fast",
    [(50, "2to12m", True), (49, "2to12m", False), (60, "lt2m", True), (40, "1to5y", True), (39, "1to5y", False), (90, "elder", False), (90, None, False)],
)
def test_fast_for_age(bpm, age, fast):
    assert breath.fast_for_age(bpm, age) is fast
