"""Breathing metronome for recording the validation clips.

    uv run metronome.py 25              # count-in, 75 s of breathing tones, then "stop"
    uv run metronome.py 15 --lead 12    # a longer count-in, to start the recording and lie down

High tone: breathe in. Low tone: breathe out. That is two tones per breath, so
15 breaths/min plays 30 tones a minute (README step 1). It plays on this laptop
with afplay (macOS). Elsewhere, pass --out and play the WAV file yourself.
"""

import argparse
import shutil
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np

SR = 44100
IN_HZ, OUT_HZ, COUNT_HZ, END_HZ = 880, 440, 660, 330


def tone(hz: float, secs: float, vol: float = 0.5) -> np.ndarray:
    t = np.arange(int(SR * secs)) / SR
    env = np.minimum(1.0, np.minimum(t, secs - t) / 0.01)  # 10 ms fades, so no clicks
    return vol * env * np.sin(2 * np.pi * hz * t)


def build(bpm: float, seconds: float, lead: int) -> np.ndarray:
    """Count-in beeps, then in/out tones at exact times (no drift), then a long end tone."""
    half = 30.0 / bpm  # seconds per half breath
    steps = int(seconds / half)
    out = np.zeros(int(SR * (lead + steps * half + 1.5)))

    def put(at: float, x: np.ndarray) -> None:
        i = int(round(at * SR))
        out[i : i + len(x)] += x

    for s in range(lead):
        put(s, tone(COUNT_HZ, 0.08))
    for k in range(steps):
        put(lead + k * half, tone(IN_HZ if k % 2 == 0 else OUT_HZ, 0.12))
    put(lead + steps * half, tone(END_HZ, 1.0))
    return out


def write_wav(path: Path, audio: np.ndarray) -> None:
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes())


def main() -> None:
    ap = argparse.ArgumentParser(description="Breathing metronome for the validation clips.")
    ap.add_argument("bpm", type=float, help="breaths per minute, e.g. 15")
    ap.add_argument("--seconds", type=float, default=75, help="length of the breathing part (README: at least 65)")
    ap.add_argument("--lead", type=int, default=5, help="count-in beeps, one a second, before the first breath")
    ap.add_argument("--out", type=Path, help="write the WAV here instead of playing it")
    a = ap.parse_args()
    if not 5 <= a.bpm <= 90:
        ap.error("bpm must be between 5 and 90")

    audio = build(a.bpm, a.seconds, a.lead)
    if a.out:
        write_wav(a.out, audio)
        print(f"wrote {a.out} ({len(audio) / SR:.1f} s)")
        return

    player, say = shutil.which("afplay"), shutil.which("say")
    if not player:
        sys.exit("afplay not found: use --out and play the file yourself")
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
        path = Path(f.name)
    try:
        write_wav(path, audio)
        print(f"{a.bpm:g} breaths/min. High tone: breathe IN. Low tone: breathe OUT.")
        print(f"{a.lead} count-in beeps, then {a.seconds:g} s of breathing, then a long low tone: stop.")
        if say:
            subprocess.run([say, f"{a.bpm:g} breaths a minute. Get ready."])
        subprocess.run([player, str(path)])
        if say:
            subprocess.run([say, "Stop. Stop recording."])
    finally:
        path.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
