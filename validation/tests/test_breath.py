import numpy as np
import pytest

import breath
from synth import FPS, breathing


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


def test_rejects_mismatched_arrays():
    with pytest.raises(ValueError):
        breath.count([0.0] * 100, [0.0] * 99, FPS)


@pytest.mark.parametrize(
    "bpm,age,fast",
    [(50, "2to12m", True), (49, "2to12m", False), (60, "lt2m", True), (40, "1to5y", True), (39, "1to5y", False), (90, "elder", False), (90, None, False)],
)
def test_fast_for_age(bpm, age, fast):
    assert breath.fast_for_age(bpm, age) is fast
