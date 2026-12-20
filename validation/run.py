"""Run measureFn's counter (backend/functions/measure/breath.py) over every extracted
clip and phone reading, and report the error against the metronome truth (plan v2 section 14).

  uv run run.py            # table + summary; writes results.csv
  uv run run.py --plot     # also plots/<clip>.png: filtered signal with counted peaks, and the spectrum
  uv run run.py --chart    # also accuracy.png: every counted reading against the metronome (README, video)
"""
from __future__ import annotations

import argparse
import csv
import json
import re
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "backend" / "functions" / "measure"))
import breath  # noqa: E402

from extract import read_manifest, truth_from_name  # noqa: E402

# Health workers' counts within +-N/min of the reference, median share (plan, ref [3]).
HUMAN = {2: 39, 3: 47, 5: 67}
TARGET_CLIPS = 30  # plan v2 section 14: "40 clips planned; stop at 30+"
# Refused attempts of set 1 that were never saved, so signals/ doesn't hold them (session-log.md, "Set 1 summary").
UNSAVED_REFUSALS = 3
SET_LABEL = "Set 1, Fri 18 Dec, counter version camera-v1."
PHONE = re.compile(r"^p\d{6}")  # readings saved by the capture dev page: p<HHMMSS>_<rate>.json
COLUMNS = ["clip", "truth", "hand", "expect", "result", "bpm", "err", "fft", "peaks", "conf", "dominance", "background", "halves", "seconds"]


def evaluate(d: Path, plot: bool) -> list[dict]:
    manifest = {r["clip"]: r for r in read_manifest(d)}
    files = sorted((d / "signals").glob("*.json"))
    if not files:
        sys.exit("No signals yet: run `uv run extract.py` first (see README)")
    rows = []
    for f in files:
        clip = f.stem
        req = json.loads(f.read_text())
        m = manifest.get(clip, {})
        truth = float(m["truth_bpm"]) if m.get("truth_bpm") else truth_from_name(clip)
        r = breath.count(req["signal"], req["background"], req["fps"], debug=plot)
        row = {
            "clip": clip,
            "truth": truth,
            "hand": float(m["hand_bpm"]) if m.get("hand_bpm") else None,
            "expect": m.get("expect") or "pass",
            "result": "count" if r.ok else r.reason,
            "bpm": r.breaths_per_min,
            "err": None if not r.ok or truth is None else r.breaths_per_min - truth,
            "conf": r.confidence,
            **{k: r.metrics.get(k) for k in ("fft", "peaks", "dominance", "background", "halves", "seconds")},
        }
        rows.append(row)
        if plot and r.trace:
            _plot(d / "plots" / f"{clip}.png", row, r, req["fps"])
    return rows


def report(rows: list[dict]) -> None:
    cells = [[_fmt(r[c], signed=c == "err") for c in COLUMNS] for r in rows]
    widths = [max(len(c), *(len(row[i]) for row in cells)) for i, c in enumerate(COLUMNS)]
    print("  ".join(c.ljust(w) for c, w in zip(COLUMNS, widths)))
    for row in cells:
        print("  ".join(v.ljust(w) for v, w in zip(row, widths)))
    print()

    should_count = [r for r in rows if r["expect"] == "pass" and r["truth"] is not None]
    counted = [r for r in should_count if r["err"] is not None]
    refused = len(should_count) - len(counted)
    if counted:
        errs = np.abs([r["err"] for r in counted])
        print(f"Readings given: {len(counted)} of {len(should_count)} clips; refusal rate {refused / len(should_count):.0%} ({refused} asked to retake)")
        print(f"Mean absolute error: {errs.mean():.1f}/min, worst {errs.max():g}/min")
        for n, human in HUMAN.items():
            print(f"Within +-{n}/min: {np.mean(errs <= n):4.0%}   (health workers: {human}%)")
    else:
        print(f"No readings given: all {len(should_count)} clips refused")

    should_refuse = [r for r in rows if r["expect"] == "refuse"]
    if should_refuse:
        wrong = [r["clip"] for r in should_refuse if r["result"] == "count"]
        print(f"Shaken clips refused: {len(should_refuse) - len(wrong)} of {len(should_refuse)}" + (f"; counted anyway: {', '.join(wrong)}" if wrong else ""))

    # Truth is the metronome, cross-checked by one hand count (v2 section 14). A big gap means the
    # breathing didn't follow the metronome, so that clip's truth is doubtful.
    paced = [r for r in should_count if r["hand"] is not None]
    off = [r["clip"] for r in paced if abs(r["hand"] - r["truth"]) > breath.AGREE_BPM]
    print(
        f"Hand counts: {len(paced)} of {len(should_count)} clips"
        + (f"; differ from the metronome by more than {breath.AGREE_BPM}/min: {', '.join(off)} (check those clips' truth)" if off else "")
    )

    phone = [r for r in counted if PHONE.match(r["clip"])]
    live = [r for r in phone if abs(r["err"]) <= breath.AGREE_BPM]
    print(
        f"\nGO/NO-GO (Fri 12:00, plan v2 section 6: a live phone count within +-{breath.AGREE_BPM}/min of the metronome):"
        f" {'PASS' if live else 'NOT YET'} - {len(live)} of {len(phone)} phone readings within +-{breath.AGREE_BPM}/min"
    )
    print(f"Validation set: {len(rows)} of {TARGET_CLIPS}+ clips recorded")


def _fmt(v, signed: bool = False) -> str:
    if v is None:
        return "-"
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return f"{v:+g}" if signed else f"{v:g}"
    return str(v)


def _plot(path: Path, row: dict, r: breath.Reading, fps: float) -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    ink, ink2, grid, axis = "#191919", "#666666", "#e7e7e7", "#c2c2c2"
    blue, orange = "#257de0", "#f47230"
    plt.rcParams.update({"font.size": 9, "text.color": ink, "axes.labelcolor": ink2, "xtick.color": ink2, "ytick.color": ink2})

    xf, peaks = r.trace["filtered"], r.trace["peaks"]
    bpm, power = r.trace["spectrum"]
    t = np.arange(len(xf)) / fps
    fig, (a1, a2) = plt.subplots(2, 1, figsize=(10, 6), height_ratios=[1.2, 1], layout="constrained")
    verdict = f"{row['bpm']}/min" if r.ok else f"refused: {r.reason}"
    truth = f"truth {row['truth']:g}/min" if row["truth"] is not None else "truth unknown"
    fig.suptitle(f"{row['clip']}  -  {truth}  -  {verdict}", x=0.01, ha="left", fontsize=11, color=ink)

    a1.plot(t, xf, color=blue, lw=1.5, label="tummy - background, filtered (px)")
    if len(peaks):
        a1.plot(t[peaks], xf[peaks], "o", ms=6, color=orange, mec="white", mew=1, label=f"counted peaks ({len(peaks)})")
    a1.set_xlabel("seconds")
    a1.legend(loc="lower right", bbox_to_anchor=(1, 1), ncols=2, frameon=False, fontsize=8)

    show = bpm <= 100
    a2.axvspan(*breath.BAND_BPM, color="#f4f4f4", lw=0)
    a2.plot(bpm[show], power[show] / power[show].max(), color=blue, lw=1.5)
    if row["truth"] is not None:
        a2.axvline(row["truth"], color=ink2, lw=1, ls="--")
        a2.annotate(f"truth {row['truth']:g}", (row["truth"], 1.02), xycoords=("data", "axes fraction"), ha="center", color=ink2, fontsize=8)
    if row["fft"] is not None:
        a2.axvline(row["fft"], color=orange, lw=1)
        a2.annotate(f"FFT {row['fft']:g}", (row["fft"], 0.9), xycoords=("data", "axes fraction"), xytext=(4, 0), textcoords="offset points", color=ink, fontsize=8)
    a2.set_xlabel("breaths per minute (shaded: band kept, 12-90)")
    a2.set_ylabel("power (relative)")
    a2.set_xlim(0, 100)

    for a in (a1, a2):
        a.grid(True, color=grid, lw=0.6)
        a.set_axisbelow(True)
        for side in ("top", "right"):
            a.spines[side].set_visible(False)
        for side in ("left", "bottom"):
            a.spines[side].set_color(axis)
    gate = "  ".join(f"{k} {row[k]}" for k in ("dominance", "background", "halves", "peaks"))
    a2.text(1, -0.32, gate, transform=a2.transAxes, ha="right", color=ink2, fontsize=8)
    path.parent.mkdir(exist_ok=True)
    fig.savefig(path, dpi=110)
    plt.close(fig)


def _chart(path: Path, rows: list[dict]) -> None:
    """One 1920 x 1080 slide: the counted readings on the +-3/min band, with the refusals beside them."""
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    ink, ink2, grid, axis, blue, band = "#191919", "#666666", "#e7e7e7", "#c2c2c2", "#257de0", "#dfebfa"
    steady = [r for r in rows if r["expect"] == "pass" and r["truth"] is not None]
    counted = [r for r in steady if r["err"] is not None]
    shaken = [r for r in rows if r["expect"] == "refuse"]
    if not counted:
        sys.exit("No counted readings to chart")
    within = sum(abs(r["err"]) <= 3 for r in counted)
    refused = len(steady) - len(counted) + UNSAVED_REFUSALS
    shaken_refused = sum(r["result"] != "count" for r in shaken)

    plt.rcParams.update({"font.family": ["Helvetica Neue", "Arial", "DejaVu Sans"], "text.color": ink})
    fig = plt.figure(figsize=(16, 9), facecolor="white")
    fig.text(0.05, 0.915, "Camera count against the metronome", fontsize=32, weight="bold", va="center")
    fig.text(0.05, 0.855, f"Every counted reading landed within {max(abs(r['err']) for r in counted):g} breath a minute", fontsize=20, color=ink2, va="center")

    ax = fig.add_axes((0.085, 0.215, 0.47, 0.575))
    lo, hi = 8, 50
    ax.fill_between([lo, hi], [lo - 3, hi - 3], [lo + 3, hi + 3], color=band, lw=0)
    ax.plot([lo, hi], [lo, hi], color=axis, lw=1.5)
    ax.plot([r["truth"] for r in counted], [r["bpm"] for r in counted], "o", ms=15, color=blue, mec="white", mew=2, clip_on=False)
    ax.annotate("±3 a minute", (21.5, 25.2), color=ink2, fontsize=16, ha="right")
    ax.set(xlim=(lo, hi), ylim=(lo, hi), xticks=range(10, 51, 10), yticks=range(10, 51, 10))
    ax.set_xlabel("Metronome, breaths a minute", fontsize=17, color=ink2, labelpad=10)
    ax.set_ylabel("Camera count, breaths a minute", fontsize=17, color=ink2, labelpad=10)
    ax.tick_params(labelsize=16, labelcolor=ink2, length=0, pad=8)
    ax.grid(True, color=grid, lw=1)
    ax.set_axisbelow(True)
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    for side in ("left", "bottom"):
        ax.spines[side].set_color(axis)

    stats = [
        (f"{within} of {len(counted)}", "counted readings within ±3 a minute"),
        (f"{HUMAN[3]}%", "health workers counting by eye, within ±3\n(median of other studies, on real patients)"),
        (f"{refused} of {len(steady) + UNSAVED_REFUSALS}", "steady attempts refused: it asked for a retake\ninstead of guessing"),
        (f"{shaken_refused} of {len(shaken)}", "deliberately shaken reading refused"),
    ]
    for i, (big, small) in enumerate(stats):
        y = 0.76 - i * 0.172
        fig.text(0.625, y, big, fontsize=36, weight="bold", va="center")
        fig.text(0.625, y - 0.038, small, fontsize=16, color=ink2, va="top", linespacing=1.3)

    fig.text(0.05, 0.05, f"{SET_LABEL} One adult team member, lying down, breathing to a metronome; phone hand-held.\n"
             "Not tested on children. Not a clinical validation.", fontsize=14, color=ink2, va="center", linespacing=1.4)
    fig.savefig(path, dpi=120)
    plt.close(fig)


def main(argv: list[str] | None = None) -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--plot", action="store_true", help="write plots/<clip>.png")
    ap.add_argument("--chart", action="store_true", help="write accuracy.png")
    ap.add_argument("--dir", type=Path, default=HERE)
    a = ap.parse_args(argv)
    rows = evaluate(a.dir, a.plot)
    report(rows)
    with (a.dir / "results.csv").open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=COLUMNS)
        w.writeheader()
        w.writerows(rows)
    if a.plot:
        print(f"Plots: {a.dir / 'plots'}")
    if a.chart:
        _chart(a.dir / "accuracy.png", rows)
        print(f"Chart: {a.dir / 'accuracy.png'}")


if __name__ == "__main__":
    main()
