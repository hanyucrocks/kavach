"""End to end on a synthetic video: a textured 'tummy' breathing at 30/min while the
whole frame shakes at 50/min. The extractor should separate the two."""
import csv
import json

import cv2
import numpy as np

import breath
import extract

W, H, FPS, SECONDS = 480, 360, 30.0, 30
TUMMY = (180, 120, 120, 120)  # x, y, w, h: inside the textured patch drawn below
BACKGROUND = (20, 40, 100, 280)


def texture(y, seed):
    rng = np.random.default_rng(seed)
    waves = [(7.3, 1.0), (13.1, 0.8), (23.7, 0.6), (41.0, 0.5)]
    return sum(a * np.sin(2 * np.pi * y / lam + rng.uniform(0, 6.3)) for lam, a in waves)


def make_video(path):
    out = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"MJPG"), FPS, (W, H))
    y = np.arange(H, dtype=float)[:, None]
    for i in range(int(FPS * SECONDS)):
        t = i / FPS
        shake = 1.0 * np.sin(2 * np.pi * 50 / 60 * t)
        breathe = 2.0 * np.sin(2 * np.pi * 30 / 60 * t)
        bg = 128 + 30 * texture(y - shake, seed=1) * np.ones((1, W))
        tummy = 128 + 30 * texture(y - shake - breathe, seed=2) * np.ones((1, W))
        img = bg.copy()
        img[100:260, 160:320] = tummy[100:260, 160:320]
        out.write(cv2.cvtColor(np.clip(img, 0, 255).astype(np.uint8), cv2.COLOR_GRAY2BGR))
    out.release()


def test_extract_separates_breathing_from_shake(tmp_path):
    (tmp_path / "clips").mkdir()
    make_video(tmp_path / "clips" / "s01_30.avi")

    extract.cmd_pick([str(tmp_path / "clips" / "s01_30.avi"), "--dir", str(tmp_path), "--tummy", ",".join(map(str, TUMMY)), "--background", ",".join(map(str, BACKGROUND))])
    with (tmp_path / "clips.csv").open() as f:
        row = next(csv.DictReader(f))
    assert row["clip"] == "s01_30" and float(row["truth_bpm"]) == 30

    extract.cmd_extract(["--dir", str(tmp_path)])
    req = json.loads((tmp_path / "signals" / "s01_30.json").read_text())
    assert set(req) == {"personId", "ageGroup", "fps", "durationS", "signal", "background"}
    assert abs(req["fps"] - FPS) < 0.5 and len(req["signal"]) == len(req["background"])

    fps = req["fps"]
    sig_rate, _ = breath.fft_rate(breath.bandpass(np.asarray(req["signal"]), fps), fps)
    bg_rate, _ = breath.fft_rate(breath.bandpass(np.asarray(req["background"]), fps), fps)
    assert abs(sig_rate - 30) <= 1, "breathing not recovered"
    assert abs(bg_rate - 50) <= 1, "shake not seen in the background box"
    sig = np.asarray(req["signal"])
    assert 1.0 < np.ptp(sig[30:-30]) / 2 < 3.0, "amplitude should be about 2 px"


def test_profile_shift_sub_pixel():
    y = np.arange(200, dtype=float)
    ref = texture(y, seed=5)
    for true in (-2.6, -0.4, 0.0, 0.3, 1.7):
        cur = texture(y - true, seed=5)
        assert abs(extract.profile_shift(ref, cur) - true) < 0.15


def track(scene, motion, frames=450, w=134, h=90, noise=2.0, seed=0):
    """Tracker positions for a box whose rows show scene(y - motion(t)), with camera noise."""
    rng = np.random.default_rng(seed)
    y = np.arange(h, dtype=float)[:, None]
    tracker, out = None, []
    for i in range(frames):
        rows = scene(y - motion(i / FPS)) * np.ones((1, w))
        crop = np.clip(np.round(rows + rng.normal(0, noise, (h, w))), 0, 255).astype(np.float32)
        p = extract.row_profile(crop, (0, 0, w, h))
        tracker = tracker or extract.Tracker(p)
        out.append(tracker.update(p))
    return np.asarray(out)


def wall(y):
    """A lit wall: a smooth brightness falloff with only a faint grain on it."""
    return 60 + 120 * (np.exp(y / 45) - 1) / (np.exp(90 / 45) - 1) + 0.3 * texture(y, seed=2)


def test_still_gradient_stays_still():
    # Set 1, p135005_12: the old dot-product score walked 6 px a frame on a background like this.
    pos = track(wall, lambda t: 0.0)
    worst = max(np.ptp(pos[i : i + 15]) for i in range(len(pos) - 15))
    assert abs(pos[-1] - pos[0]) < 1.0, "a still box drifted"
    assert worst < 2.5, "a still box would show the phone's 'hold it still' warning (SHAKE_PX)"


def test_tracker_follows_a_breathing_edge():
    def edge(y):  # the tummy's upper edge: dark above, light below
        return 70 + 100 / (1 + np.exp(-(y - 45) / 3))

    def breathe(t):
        return 3.0 * np.sin(2 * np.pi * 35 / 60 * t)

    pos = track(edge, breathe, frames=600)
    truth = np.array([breathe(i / FPS) for i in range(600)])
    assert np.max(np.abs(pos - truth)) < 1.0
