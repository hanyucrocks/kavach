"""The hand-count cross-check (plan v2 section 14) and the Fri 12:00 go/no-go line in run.py."""
import csv
import json

import extract
import run
from synth import FPS, breathing


def rows(d):
    with (d / "clips.csv").open() as f:
        return list(csv.DictReader(f))


def save_signal(d, clip, bpm):
    sig, bg = breathing(bpm)
    (d / "signals").mkdir(exist_ok=True)
    body = {"personId": f"VAL-{clip}", "ageGroup": "60to74y", "fps": FPS, "signal": sig.tolist(), "background": bg.tolist()}
    (d / "signals" / f"{clip}.json").write_text(json.dumps(body))


def test_hand_adds_a_row_for_a_phone_reading(tmp_path):
    extract.cmd_hand(["p093015_25", "24", "--dir", str(tmp_path)])
    (row,) = rows(tmp_path)
    assert row["clip"] == "p093015_25" and float(row["truth_bpm"]) == 25 and float(row["hand_bpm"]) == 24
    assert row["expect"] == "pass" and row["tx"] == ""


def test_hand_updates_and_pick_keeps_it(tmp_path):
    extract.cmd_hand(["c01_15", "16", "--dir", str(tmp_path)])
    extract.cmd_hand(["c01_15.mp4", "15", "--dir", str(tmp_path)])  # a second count replaces the first
    (row,) = rows(tmp_path)
    assert float(row["hand_bpm"]) == 15

    # Re-picking the boxes without --hand keeps the hand count. pick only needs the video for drawing.
    (tmp_path / "clips").mkdir()
    extract.cmd_pick([str(tmp_path / "clips" / "c01_15.mp4"), "--dir", str(tmp_path), "--tummy", "0,0,40,40", "--background", "50,0,40,40"])
    (row,) = rows(tmp_path)
    assert float(row["hand_bpm"]) == 15 and row["tx"] == "0"


def test_report_flags_off_pace_clips_and_passes_go_no_go(tmp_path, capsys):
    save_signal(tmp_path, "p093015_20", 20)  # phone reading, counted within +-3
    save_signal(tmp_path, "c02_30", 30)
    extract.cmd_hand(["p093015_20", "21", "--dir", str(tmp_path)])
    extract.cmd_hand(["c02_30", "36", "--dir", str(tmp_path)])  # breathing didn't follow the metronome
    capsys.readouterr()

    run.report(run.evaluate(tmp_path, plot=False))
    out = capsys.readouterr().out
    assert "Hand counts: 2 of 2 clips" in out and "c02_30" in out.split("Hand counts:")[1]
    assert "refusal rate 0%" in out
    assert "GO/NO-GO" in out and "PASS - 1 of 1 phone readings" in out


def test_go_no_go_waits_for_a_phone_reading(tmp_path, capsys):
    save_signal(tmp_path, "c01_20", 20)  # a recorded clip is not a live phone count
    run.report(run.evaluate(tmp_path, plot=False))
    out = capsys.readouterr().out
    assert "NOT YET - 0 of 0 phone readings" in out
    assert "Validation set: 1 of 30+ clips" in out
