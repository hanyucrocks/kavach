"""Breath counting for measureFn: the cloud half of docs/SPEC.md section 3.3.

Pure numpy/scipy with no AWS code, so the Lambda (app.py) and the validation
harness (validation/run.py) run exactly the same maths.

Pipeline: detrend -> band-pass 12-90/min -> two independent estimates
(FFT peak, peak counting) -> quality gate -> count or refusal.

Breathing slower than 12/min can't be counted, and it must not be mistaken for a normal rate:
the band-pass removes the breath itself and keeps its harmonics, so 8/min would read as 16.
slower_peak() looks for that slower breath in the signal before the band-pass.
"""
from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np
from scipy import signal as sps

# --- Fixed by the plan ------------------------------------------------------
BAND_BPM = (12.0, 90.0)  # keep 12-90 breaths per minute
AGREE_BPM = 3.0  # FFT and peak-count estimates must agree within 3/min

# --- Starting guesses: tune these on the validation clips -------------------
# (SPEC section 6, item 5: tolerances, check -> reason mapping, confidence)
MIN_SECONDS = 20.0  # refuse readings shorter than this
HALVES_BPM = 6.0  # "first half ~ second half": max gap between half-signal FFT rates
BACKGROUND_MAX = 0.6  # "background still": background in-band RMS / signal in-band RMS
DOMINANCE_MIN = 0.3  # "clear dominant peak": share of in-band power near the FFT peak
PEAK_HALF_WIDTH_BPM = 3.0  # what counts as "near" the peak
PROMINENCE_STD = 1.0  # peak counting: minimum prominence, in std of the filtered signal
FILTER_ORDER = 2
SLOWER_MAX = 1.0  # refuse when a breath at 1/2 or 1/3 of the counted rate is stronger than the count
SLOWER_HALF_WIDTH_BPM = 1.5  # how far from exactly 1/2 or 1/3 to look

# Fast-breathing thresholds (SPEC 3.1). Keys follow the ageGroup enum, which is
# TBD at the freeze: only "2to12m" appears in the plan. The elder threshold is
# TBD with the doctor mentor, so elders get no fastForAge yet.
FAST_BPM: dict[str, float] = {"lt2m": 60, "2to12m": 50, "1to5y": 40}


@dataclass
class Reading:
    ok: bool
    breaths_per_min: int | None = None
    confidence: float | None = None
    fft_bpm: float | None = None
    peaks_bpm: float | None = None
    reason: str | None = None  # phone_moving | person_moving | weak_signal
    metrics: dict = field(default_factory=dict)  # gate values, numbers only (safe to log)
    trace: dict = field(default_factory=dict)  # arrays for plotting, only when debug=True


def bandpass(x: np.ndarray, fs: float) -> np.ndarray:
    lo, hi = (b / 60.0 for b in BAND_BPM)
    sos = sps.butter(FILTER_ORDER, [lo, hi], btype="bandpass", fs=fs, output="sos")
    return sps.sosfiltfilt(sos, x)


def spectrum(x: np.ndarray, fs: float) -> tuple[np.ndarray, np.ndarray]:
    """Power spectrum in breaths/min, Hann window, zero-padded for finer peak position."""
    n = len(x)
    nfft = max(8192, 1 << (n - 1).bit_length())
    power = np.abs(np.fft.rfft(x * np.hanning(n), nfft)) ** 2
    bpm = np.fft.rfftfreq(nfft, 1.0 / fs) * 60.0
    return bpm, power


def fft_rate(x: np.ndarray, fs: float) -> tuple[float, float]:
    """(rate at the in-band spectral peak, share of in-band power near that peak)."""
    bpm, power = spectrum(x, fs)
    band = (bpm >= BAND_BPM[0]) & (bpm <= BAND_BPM[1])
    fb, pb = bpm[band], power[band]
    total = pb.sum()
    if total <= 0:
        return float("nan"), 0.0
    i = int(np.argmax(pb))
    rate = fb[i]
    if 0 < i < len(pb) - 1:  # parabolic interpolation on log power
        a, b, c = np.log(pb[i - 1 : i + 2] + 1e-30)
        denom = a - 2 * b + c
        if denom != 0:
            rate += 0.5 * (a - c) / denom * (fb[1] - fb[0])
    near = np.abs(fb - fb[i]) <= PEAK_HALF_WIDTH_BPM
    return float(rate), float(pb[near].sum() / total)


def peak_rate(x: np.ndarray, fs: float) -> tuple[float | None, np.ndarray]:
    """Rate from counted peaks (independent of the FFT): intervals between first and last peak."""
    min_distance = max(1, int(fs * 60.0 / BAND_BPM[1]))
    peaks, _ = sps.find_peaks(x, distance=min_distance, prominence=PROMINENCE_STD * np.std(x))
    if len(peaks) < 3:
        return None, peaks
    span_s = (peaks[-1] - peaks[0]) / fs
    return float((len(peaks) - 1) * 60.0 / span_s), peaks


def slower_peak(x: np.ndarray, fs: float, rate: float) -> float:
    """How strong a breath below the band is, next to the counted one: the spectral peak at 1/2 or
    1/3 of `rate`, over the peak at `rate`, before the band-pass. Slow breathing gives 1.5 or more;
    0 when there is no separate peak there (a slow lean only slopes, it doesn't peak)."""
    bpm, power = spectrum(sps.detrend(x), fs)
    counted = power[np.abs(bpm - rate) <= SLOWER_HALF_WIDTH_BPM].max(initial=0.0)
    strongest = 0.0
    for slower in (rate / 2, rate / 3):
        if slower >= BAND_BPM[0]:
            continue  # inside the band: the FFT peak and the peak count already see it
        near = np.flatnonzero(np.abs(bpm - slower) <= SLOWER_HALF_WIDTH_BPM)
        i = near[np.argmax(power[near])]
        if 0 < i < len(power) - 1 and power[i] >= power[i - 1] and power[i] >= power[i + 1]:
            strongest = max(strongest, float(power[i]))
    return strongest / float(counted) if counted > 0 else 0.0


def _rms(x: np.ndarray) -> float:
    return float(np.sqrt(np.mean(np.square(x))))


def count(signal, background, fps: float, debug: bool = False) -> Reading:
    """Count breaths per minute from the phone's motion signal, or refuse with a reason."""
    x = np.asarray(signal, dtype=float)
    b = np.asarray(background, dtype=float)
    if x.ndim != 1 or x.shape != b.shape:
        raise ValueError("signal and background must be 1-D arrays of the same length")
    if fps <= 0:
        raise ValueError("fps must be positive")

    seconds = len(x) / fps
    if seconds < MIN_SECONDS or not (np.isfinite(x).all() and np.isfinite(b).all()):
        return Reading(ok=False, reason="weak_signal", metrics={"seconds": round(seconds, 1)})

    xf = bandpass(sps.detrend(x), fps)
    bf = bandpass(sps.detrend(b), fps)
    x_rms = _rms(xf)
    if x_rms == 0:
        return Reading(ok=False, reason="weak_signal", metrics={"seconds": round(seconds, 1)})

    fft_bpm, dominance = fft_rate(xf, fps)
    peaks_bpm, peaks = peak_rate(xf, fps)
    half = len(xf) // 2
    first_bpm, _ = fft_rate(xf[:half], fps)
    second_bpm, _ = fft_rate(xf[half:], fps)
    background_ratio = _rms(bf) / x_rms
    slower = slower_peak(x, fps, fft_bpm)

    metrics = {
        "seconds": round(seconds, 1),
        "fft": round(fft_bpm, 1),
        "peaks": None if peaks_bpm is None else round(peaks_bpm, 1),
        "dominance": round(dominance, 3),
        "background": round(background_ratio, 3),
        "halves": round(abs(first_bpm - second_bpm), 1),
        "slower": round(slower, 3),
    }
    trace = {"filtered": xf, "peaks": peaks, "spectrum": spectrum(xf, fps)} if debug else {}

    # Gate. Which failed check maps to which reason is a first guess (SPEC 6, item 5).
    reason = None
    if background_ratio > BACKGROUND_MAX:
        reason = "phone_moving"
    elif dominance < DOMINANCE_MIN or peaks_bpm is None:
        reason = "weak_signal"
    elif abs(first_bpm - second_bpm) > HALVES_BPM or abs(fft_bpm - peaks_bpm) > AGREE_BPM:
        reason = "person_moving"
    elif slower > SLOWER_MAX:
        reason = "weak_signal"  # too slow for the camera: the retry leads to a hand count
    if reason:
        return Reading(ok=False, reason=reason, metrics=metrics, trace=trace)

    # Placeholder confidence: peak dominance, discounted when the estimates disagree.
    agreement = 1.0 - min(abs(fft_bpm - peaks_bpm) / AGREE_BPM, 1.0)
    confidence = round(float(np.clip(dominance * (0.5 + 0.5 * agreement), 0.0, 1.0)), 2)

    return Reading(
        ok=True,
        breaths_per_min=int(round((fft_bpm + peaks_bpm) / 2)),
        confidence=confidence,
        fft_bpm=round(fft_bpm, 1),
        peaks_bpm=round(peaks_bpm, 1),
        metrics=metrics,
        trace=trace,
    )


def fast_for_age(breaths_per_min: float, age_group: str | None) -> bool:
    limit = FAST_BPM.get(age_group or "")
    return limit is not None and breaths_per_min >= limit
