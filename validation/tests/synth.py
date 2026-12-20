"""Synthetic motion signals for the tests: a breathing sine plus noise, drift or shake,
and breaths with a more lifelike shape."""
import numpy as np

FPS = 30.0


def breathing(bpm, seconds=60.0, amp=1.0, noise=0.2, drift=0.0, bg_noise=0.05, seed=0):
    rng = np.random.default_rng(seed)
    t = np.arange(int(seconds * FPS)) / FPS
    sig = amp * np.sin(2 * np.pi * bpm / 60 * t + 0.7) + noise * rng.standard_normal(t.size) + drift * t / seconds
    bg = bg_noise * rng.standard_normal(t.size)
    return sig, bg


def shaped(bpm, second, third, seconds=60.0, noise=0.05, bg_noise=0.05, seed=1):
    """Breathing with harmonics: `second` and `third` are their sizes next to the breath itself."""
    rng = np.random.default_rng(seed)
    t = np.arange(int(seconds * FPS)) / FPS
    w = 2 * np.pi * bpm / 60
    sig = np.sin(w * t) + second * np.sin(2 * w * t + 0.6) + third * np.sin(3 * w * t + 0.3)
    return sig + noise * rng.standard_normal(t.size), bg_noise * rng.standard_normal(t.size)
