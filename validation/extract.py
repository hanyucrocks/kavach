"""Turn recorded clips into motion signals, the way the phone will (docs/SPEC.md 3.3).

Each frame: average every row of the tummy box, and of the background box, into a
brightness profile; find how far each profile moved up or down (1-D cross-correlation,
sub-pixel); record tummy shift minus background shift. The output is a POST /measure
request body, so the same file can be sent to the deployed API.

  uv run extract.py pick clips/c01_15.mp4        # draw the tummy box, then a background box
  uv run extract.py                              # every clip in clips.csv -> signals/<clip>.json
  uv run extract.py --force                      # redo clips that already have a signal
  uv run extract.py hand p093015_25 24           # the other member's 60 s hand count (any clip or phone reading)
"""
from __future__ import annotations

import argparse
import csv
import json
import re
import sys
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
WORK_WIDTH = 480  # frames are scaled to this width first, like a phone canvas; boxes use these pixels
MAX_LAG = 6  # px searched each way between a frame and its key frame
REKEY_PX = 3.0  # take a new key frame once the shift passes this
TRIM_START_S = 2.0  # drop the shutter tap and auto-exposure settling
TRIM_END_S = 1.0  # drop the stop tap
FIELDS = ["clip", "truth_bpm", "hand_bpm", "age_group", "tx", "ty", "tw", "th", "bx", "by", "bw", "bh", "expect", "notes"]
VIDEO_EXTS = {".mp4", ".mov", ".m4v", ".avi", ".mkv", ".webm"}

Box = tuple[int, int, int, int]  # x, y, w, h in WORK_WIDTH pixels


# --- Signal extraction (keep in step with the phone's capture module) --------------


def to_work(frame: np.ndarray) -> np.ndarray:
    h, w = frame.shape[:2]
    if w != WORK_WIDTH:
        frame = cv2.resize(frame, (WORK_WIDTH, round(h * WORK_WIDTH / w)), interpolation=cv2.INTER_AREA)
    return cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY).astype(np.float32)


def row_profile(gray: np.ndarray, box: Box) -> np.ndarray:
    x, y, w, h = box
    p = gray[y : y + h, x : x + w].mean(axis=1, dtype=np.float64)  # float64, as the phone
    p = p - p.mean()
    s = p.std()
    return p / s if s > 0 else p


def _ncc(core: np.ndarray, seg: np.ndarray) -> float:
    """core (already centred) against seg, centred and scaled to unit length here."""
    s = seg - seg.mean()
    norm = float(np.sqrt(s @ s))
    return float(core @ s) / norm if norm > 0 else 0.0


def profile_shift(ref: np.ndarray, cur: np.ndarray, max_lag: int = MAX_LAG) -> float:
    """Sub-pixel shift of cur against ref in px; positive means it moved down the image.

    Each lag is scored by normalised correlation: the stretch of cur it compares is centred and
    scaled first. A raw dot product favours whichever stretch is brightest, so on a smooth
    gradient (a lit wall, a blanket) it picked the end of the search every frame and the tracker
    walked 6 px a frame while nothing moved (set 1, p135005_12: 10,799 px in a minute).
    """
    n = len(ref)
    core = ref[max_lag : n - max_lag]
    core = core - core.mean()
    scores = np.array([_ncc(core, cur[max_lag + k : n - max_lag + k]) for k in range(-max_lag, max_lag + 1)])
    i = int(np.argmax(scores))
    shift = float(i - max_lag)
    if 0 < i < len(scores) - 1:  # parabolic refinement around the best whole-pixel lag
        a, b, c = scores[i - 1 : i + 2]
        denom = a - 2 * b + c
        if denom < 0:
            shift += 0.5 * (a - c) / denom
    return shift


class Tracker:
    """Position of one box over time: shift against a key frame, re-keyed as it drifts."""

    def __init__(self, first: np.ndarray):
        self.key, self.offset = first, 0.0

    def update(self, profile: np.ndarray) -> float:
        s = profile_shift(self.key, profile)
        pos = self.offset + s
        if abs(s) > REKEY_PX:
            self.key, self.offset = profile, pos
        return pos


def extract_signal(video: Path, tummy: Box, background: Box) -> tuple[float, np.ndarray, np.ndarray]:
    """(fps, tummy shift - background shift, background shift), resampled to even spacing."""
    cap = cv2.VideoCapture(str(video))
    if not cap.isOpened():
        raise RuntimeError(f"cannot open {video} (HEVC? re-record as H.264, see README)")
    nominal_fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    times, tum, bg = [], [], []
    trackers = None
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        gray = to_work(frame)
        _check_box(tummy, gray.shape, "tummy")
        _check_box(background, gray.shape, "background")
        pt, pb = row_profile(gray, tummy), row_profile(gray, background)
        if trackers is None:
            trackers = (Tracker(pt), Tracker(pb))
        times.append(cap.get(cv2.CAP_PROP_POS_MSEC) / 1000.0)
        tum.append(trackers[0].update(pt))
        bg.append(trackers[1].update(pb))
    cap.release()
    if len(times) < 2:
        raise RuntimeError(f"no frames decoded from {video}")
    return finish_signal(times, tum, bg, nominal_fps)


def finish_signal(times, tum, bg, nominal_fps: float, trim_start_s: float = TRIM_START_S, trim_end_s: float = TRIM_END_S):
    """(fps, tummy - background, background): resampled to even spacing, then trimmed.

    The phone runs the same steps (finishSignal in frontend/src/asha/capture/motion.ts),
    with no end trim because nobody taps a stop button there.
    """
    t = np.asarray(times, dtype=float)
    if t[-1] > t[0] and np.all(np.diff(t) > 0):  # real timestamps: resample onto an even grid
        fps = (len(t) - 1) / (t[-1] - t[0])
        grid = t[0] + np.arange(len(t)) / fps
        tum, bg = np.interp(grid, t, tum), np.interp(grid, t, bg)
    else:
        fps = nominal_fps
    tum, bg = np.asarray(tum, dtype=float), np.asarray(bg, dtype=float)
    lo, hi = int(trim_start_s * fps), len(tum) - int(trim_end_s * fps)
    if hi - lo < fps * 10:  # too short to trim: keep it all and let the gate decide
        lo, hi = 0, len(tum)
    return float(fps), tum[lo:hi] - bg[lo:hi], bg[lo:hi]


def _check_box(box: Box, shape, name: str) -> None:
    x, y, w, h = box
    if x < 0 or y < 0 or x + w > shape[1] or y + h > shape[0]:
        raise ValueError(f"{name} box {box} is outside the {shape[1]}x{shape[0]} frame: pick it again")
    if h < 4 * MAX_LAG or w < 8:
        raise ValueError(f"{name} box {box} is too small: make it at least {4 * MAX_LAG} px tall")


# --- Manifest -----------------------------------------------------------------------


def read_manifest(d: Path) -> list[dict]:
    path = d / "clips.csv"
    if not path.exists():
        return []
    with path.open(newline="") as f:
        return list(csv.DictReader(f))


def write_manifest(d: Path, rows: list[dict]) -> None:
    with (d / "clips.csv").open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        w.writerows({k: r.get(k, "") for k in FIELDS} for r in rows)


def truth_from_name(clip: str) -> float | None:
    m = re.search(r"_(\d+(?:\.\d+)?)$", clip)  # c01_15 -> 15
    return float(m.group(1)) if m else None


def find_video(d: Path, clip: str) -> Path | None:
    for p in sorted((d / "clips").glob(f"{clip}.*")):
        if p.suffix.lower() in VIDEO_EXTS:
            return p
    return None


def boxes_of(row: dict) -> tuple[Box, Box]:
    t = tuple(int(row[k]) for k in ("tx", "ty", "tw", "th"))
    b = tuple(int(row[k]) for k in ("bx", "by", "bw", "bh"))
    return t, b  # type: ignore[return-value]


# --- Commands -----------------------------------------------------------------------


def cmd_pick(argv: list[str]) -> None:
    ap = argparse.ArgumentParser(prog="extract.py pick", description="Choose the tummy and background boxes for one clip.")
    ap.add_argument("video", type=Path)
    ap.add_argument("--truth", type=float, help="breaths/min (default: from the name, c01_15 -> 15)")
    ap.add_argument("--age", default="2to12m", help="ageGroup sent with the reading (only affects fastForAge)")
    ap.add_argument("--expect", choices=["pass", "refuse"], default="pass", help="refuse: a clip shaken on purpose")
    ap.add_argument("--notes", default="")
    ap.add_argument("--hand", type=float, help="the 60 s hand count by the member who wasn't breathing (plan v2 section 14)")
    ap.add_argument("--tummy", help="x,y,w,h instead of drawing (pixels at width %d)" % WORK_WIDTH)
    ap.add_argument("--background", help="x,y,w,h instead of drawing")
    ap.add_argument("--dir", type=Path, default=HERE)
    a = ap.parse_args(argv)

    clip = a.video.stem
    truth = a.truth if a.truth is not None else truth_from_name(clip)
    if truth is None:
        sys.exit("Give --truth N (breaths/min), or name the clip like c01_15.mp4")
    if a.video.resolve().parent != (a.dir / "clips").resolve():
        print(f"note: extract.py reads videos from {a.dir / 'clips'}; move {a.video.name} there")

    if a.tummy and a.background:
        tummy, background = _parse_box(a.tummy), _parse_box(a.background)
    else:
        frame = _frame_at(a.video, TRIM_START_S + 0.5)
        tummy = _select(frame, "TUMMY: drag over the part that rises and falls, then ENTER")
        background = _select(frame, "BACKGROUND: drag over something still (bed, floor), then ENTER", tummy)

    old = {r["clip"]: r for r in read_manifest(a.dir)}
    hand = a.hand if a.hand is not None else old.get(clip, {}).get("hand_bpm", "")  # re-picking keeps the hand count
    rows = [r for c, r in old.items() if c != clip]
    rows.append(
        dict(zip(["tx", "ty", "tw", "th"], tummy))
        | dict(zip(["bx", "by", "bw", "bh"], background))
        | {"clip": clip, "truth_bpm": truth, "hand_bpm": hand, "age_group": a.age, "expect": a.expect, "notes": a.notes}
    )
    rows.sort(key=lambda r: r["clip"])
    write_manifest(a.dir, rows)
    print(f"{clip}: truth {truth:g}/min, tummy {tummy}, background {background} -> clips.csv")


def cmd_hand(argv: list[str]) -> None:
    ap = argparse.ArgumentParser(
        prog="extract.py hand",
        description="Record the hand count for a clip or a phone reading (truth = metronome, cross-checked by one hand count).",
    )
    ap.add_argument("clip", help="clip or signal name without the extension, e.g. c01_15 or p093015_25")
    ap.add_argument("bpm", type=float, help="breaths counted by hand over 60 s by the member who wasn't breathing")
    ap.add_argument("--expect", choices=["pass", "refuse"], help="refuse: shaken on purpose (only for a new row)")
    ap.add_argument("--notes", help="replaces the row's notes")
    ap.add_argument("--dir", type=Path, default=HERE)
    a = ap.parse_args(argv)

    clip = Path(a.clip).stem
    rows = read_manifest(a.dir)
    row = next((r for r in rows if r["clip"] == clip), None)
    if row is None:  # a phone reading: its signal came from the dev page, so it has no boxes
        if truth_from_name(clip) is None:
            sys.exit(f"{clip} isn't in clips.csv and its name has no rate (like p093015_25)")
        row = {"clip": clip, "truth_bpm": truth_from_name(clip), "expect": a.expect or "pass", "notes": "phone reading"}
        rows.append(row)
    row["hand_bpm"] = a.bpm
    if a.notes is not None:
        row["notes"] = a.notes
    rows.sort(key=lambda r: r["clip"])
    write_manifest(a.dir, rows)
    print(f"{clip}: metronome {float(row['truth_bpm']):g}/min, hand count {a.bpm:g}/min -> clips.csv")


def cmd_extract(argv: list[str]) -> None:
    ap = argparse.ArgumentParser(prog="extract.py", description="Extract signals for every clip in clips.csv.")
    ap.add_argument("--force", action="store_true", help="redo clips that already have a signal")
    ap.add_argument("--dir", type=Path, default=HERE)
    a = ap.parse_args(argv)

    rows = read_manifest(a.dir)
    if not rows:
        sys.exit("clips.csv is empty: run `uv run extract.py pick clips/<clip>.mp4` first")
    (a.dir / "signals").mkdir(exist_ok=True)
    for r in rows:
        clip = r["clip"]
        out = a.dir / "signals" / f"{clip}.json"
        if out.exists() and not a.force:
            print(f"{clip}: signal exists (--force to redo)")
            continue
        video = find_video(a.dir, clip)
        if video is None:
            print(f"{clip}: no video in {a.dir / 'clips'}, skipped")
            continue
        tummy, background = boxes_of(r)
        fps, sig, bg = extract_signal(video, tummy, background)
        request = {
            "personId": f"VAL-{clip}",
            "ageGroup": r.get("age_group") or "2to12m",
            "fps": round(fps, 3),
            "durationS": round(len(sig) / fps, 1),
            "signal": [round(float(v), 4) for v in sig],
            "background": [round(float(v), 4) for v in bg],
        }
        out.write_text(json.dumps(request, separators=(",", ":")) + "\n")
        print(f"{clip}: {len(sig)} samples, {fps:.2f} fps, {len(sig) / fps:.1f} s -> {out.relative_to(a.dir)}")


def _parse_box(s: str) -> Box:
    parts = [int(v) for v in s.split(",")]
    if len(parts) != 4:
        raise SystemExit(f"box must be x,y,w,h: {s}")
    return tuple(parts)  # type: ignore[return-value]


def _frame_at(video: Path, seconds: float) -> np.ndarray:
    cap = cv2.VideoCapture(str(video))
    cap.set(cv2.CAP_PROP_POS_MSEC, seconds * 1000)
    ok, frame = cap.read()
    if not ok:
        cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
        ok, frame = cap.read()
    cap.release()
    if not ok:
        raise SystemExit(f"cannot read {video} (HEVC? re-record as H.264, see README)")
    return cv2.cvtColor(to_work(frame).astype(np.uint8), cv2.COLOR_GRAY2BGR)


def _select(frame: np.ndarray, title: str, shown: Box | None = None) -> Box:
    scale = min(1.0, 760 / frame.shape[0])  # keep tall portrait frames on a laptop screen
    view = cv2.resize(frame, None, fx=scale, fy=scale) if scale < 1 else frame.copy()
    if shown:
        x, y, w, h = (round(v * scale) for v in shown)
        cv2.rectangle(view, (x, y), (x + w, y + h), (0, 200, 255), 2)
    x, y, w, h = cv2.selectROI(title, view, showCrosshair=True, fromCenter=False)
    cv2.destroyAllWindows()
    cv2.waitKey(1)
    if w == 0 or h == 0:
        raise SystemExit("No box drawn; nothing saved")
    return tuple(round(v / scale) for v in (x, y, w, h))  # type: ignore[return-value]


if __name__ == "__main__":
    args = sys.argv[1:]
    if args and args[0] == "pick":
        cmd_pick(args[1:])
    elif args and args[0] == "hand":
        cmd_hand(args[1:])
    else:
        cmd_extract(args)
