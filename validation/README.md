# Validation: the breath counter on recorded clips

This folder checks measureFn's counter against clips recorded at known breathing rates. The counter itself lives in [backend/functions/measure/breath.py](../backend/functions/measure/breath.py). Both the Lambda and these scripts import that same file, so a number seen here is the number the API returns.

Two things depend on it (plan v2, [kavach-plan-v2.pdf](../docs/kavach-plan-v2.pdf)):

- **Fri 12:00 go/no-go (§6):** a live phone count within ±3/min of the metronome makes the camera the main method in the demo. If it fails, the demo loop runs on tap counting, and the camera stays in the app and video, labelled experimental, with work on it until Sat 14:00.
- **The validation table (§14):** 30+ clips. It reports mean error, the share within ±2, ±3 and ±5/min next to health workers' 39%, 47% and 67%, the refusal rate, and any shaken clip that got a count.

## Setup (once)

```sh
cd validation
uv sync          # Python 3.13 (same as the Lambda), numpy, scipy, opencv, matplotlib, pytest
uv run pytest -q # 36 tests on synthetic signals and a synthetic video; all should pass
```

## 1. Record the clips

Protocol from plan v2 §14 (PLAN-CHANGES rows 12 and 43):

- **Who:** A breathes. A family volunteer, who isn't filmed, holds the phone and counts by hand (row 43). The metronome can play on the laptop's speakers (set 1 did) or in A's earphones; with speakers the hand count isn't blind to the tones, so the session log says which. Any reading taken without the volunteer (phone on a stand) is reported separately, because a phone on a stand doesn't shake. Vary the conditions instead of the people: lying and reclining, t-shirt and sweater, daylight and dim light with the torch.
- **Rates:** 12, 16, 20, 25, 30, 35, 40, 45 per minute, in 4 sets of 8. Breathe shallowly at the higher rates, rest between takes, and stop if dizzy. Child-range rates (30–70) only on a hand-under-blanket rig. Add 3 shaken clips. 40 are planned; stop at 30+.
- **Truth:** the metronome rate, cross-checked by the volunteer's 60 s hand count. Record it with `--hand` (step 2) or `extract.py hand` (below). `run.py` flags any clip where the two differ by more than 3/min, because that clip's truth is doubtful.
- **Two ways to record:**
  - **On the phone, through the capture module (preferred).** Use the dev page (see [capture/README.md](../frontend/src/asha/capture/README.md)). **Save signal** downloads `p<HHMMSS>_<rate>.json`; copy it into `signals/`. This tests the real phone path, and these readings are what the go/no-go counts. Then record the hand count with `uv run extract.py hand p093015_25 24`. No video exists for these, so skip steps 2 and 3's extraction.
  - **As a video**, using the rest of this section. Use it for the blanket rig, or to keep a clip for re-tuning.
- **Metronome:** `uv run metronome.py <rate>`, or set any metronome to twice the breath rate, so 30 clicks for 15 breaths/min. Breathe in on one click and out on the next.
- **Pose:** the person lies on their back. The tracker follows the line where the tummy meets the background, so that line needs contrast: a plain dark shirt against a light wall works. A plain shirt against a background of the same shade gives it nothing to follow; then use clothes with some pattern or folds.
- **Framing:**
  - Stand or sit at the person's side. Hold the phone upright (portrait) about 50 cm from the tummy, tilted about 45° down. Don't film from straight overhead.
  - The counter measures up-and-down movement in the picture. From the side, the tummy rising shows as clear up-and-down movement. From above, it only shows as a slight zoom.
  - Keep the tummy's upper edge, where it meets the background, and something still in frame: the bed, the wall, a pillow.
  - Frame the torso only, with no face.
  - Hold the phone by hand, the way an ASHA would. If you're recording alone, rest it on a stack of books for now and note that in `--notes`.
- **Length:** at least 65 seconds. The first 2 s and the last 1 s are trimmed off to drop the taps on the record button.
- **Format:**
  - Use 30 fps.
  - On iPhone, go to Settings → Camera → Formats and choose **Most Compatible** (H.264).
  - If a clip won't open, convert it with `ffmpeg -i in.mov -c:v libx264 -an out.mp4`.
- **Name:** use `c01_15.mp4`, `c02_25.mp4` and so on: clip number, underscore, breaths/min. The true rate is read from the name.
- **Shaken clips:** shake the phone on purpose and name them with an `x`, like `x07_25.mp4`. They check that the counter refuses instead of guessing.

Copy the videos into `validation/clips/`. That folder is git-ignored. **Videos never leave this laptop:** they aren't committed or uploaded, in line with "no video leaves the phone". Only the extracted numbers in `signals/` are committed.

## 2. Pick the boxes (once per clip)

```sh
uv run extract.py pick clips/c01_15.mp4 --hand 15        # with the other member's hand count
uv run extract.py pick clips/x07_25.mp4 --expect refuse   # a shaken clip
uv run extract.py hand c01_15 16                          # add or correct a hand count later
```

For each clip, two windows open, one after the other:

1. Drag a box over the part of the tummy that rises and falls, then press ENTER.
2. Drag a box over something still, then press ENTER.

Each box needs to be at least 24 px tall. The boxes are saved to `clips.csv`, together with the true rate, the hand count and whether the clip should count or be refused. Re-picking a clip keeps its hand count.

## 3. Extract the signals, then run the counter

```sh
uv run extract.py          # every clip in clips.csv -> signals/<clip>.json (--force to redo)
uv run run.py --plot       # table, summary, results.csv, plots/<clip>.png
```

`run.py` prints one row per clip and phone reading:

| Column | Meaning |
|---|---|
| `truth`, `hand` | The metronome rate, and the hand count that cross-checks it |
| `fft`, `peaks` | The two independent estimates |
| `dominance` | Share of in-band power near the FFT peak |
| `background` | Background motion ÷ tummy motion |
| `halves` | Gap between the first-half and second-half rates |

It then reports the summary that goes on the slide (v2 §14):

- mean error, and the share of readings within ±2, ±3 and ±5/min next to health workers' 39%, 47% and 67%;
- the refusal rate;
- any shaken clip that got a count;
- clips whose hand count is more than 3/min off the metronome.

Last come the Fri 12:00 go/no-go verdict, which passes on a phone reading (`p…`) within ±3/min, and the count towards 30+ clips.

Each `signals/<clip>.json` is already a `POST /measure` body. Once B's stack is up, you can send it to the live API:

```sh
curl -s -X POST "$API_URL/measure" -H 'content-type: application/json' --data @signals/c01_15.json
```

## 4. Tune

Every tunable is a constant at the top of `breath.py`. Change one, then re-run `uv run run.py --plot`; you don't need to re-extract.

| Constant | Start | Raise it if… | Lower it if… |
|---|---|---|---|
| `DOMINANCE_MIN` | 0.3 | noisy clips get counted wrongly | good clips are refused as `weak_signal` |
| `BACKGROUND_MAX` | 0.6 | hand-held clips are refused as `phone_moving` | shaken clips still get a count |
| `HALVES_BPM` | 6 | steady clips are refused as `person_moving` | clips with a pause or shift still get a count |
| `PROMINENCE_STD` | 1.0 | the peaks panel shows extra small peaks | it misses real breaths |
| `MIN_SECONDS` | 20 | | |
| `PEAK_HALF_WIDTH_BPM` | 3 | | |

`BAND_BPM` (12–90) and `AGREE_BPM` (3) come straight from the plan. Leave those two alone.

What to look for in `plots/<clip>.png`:

- **Top panel:** the filtered signal should show one smooth hump per breath, with one orange dot on each hump.
- **Bottom panel:** the spectrum should have one tall peak on the dashed truth line.
- **Two peaks** in the spectrum, one at twice the rate, means the tummy box is catching both edges of a fold. Re-pick it with `extract.py pick`.
- **Flat or ragged signal** means the box has too little texture.

The final tolerances, which failed check maps to which reason, and the confidence formula are TBD in [SPEC §6](../docs/SPEC.md) item 5. Once the clips pass, record the values there, with B agreeing, because the SPEC is frozen.

## How the counter works

This section describes the code; it follows SPEC §3.3.

**On the phone:** `extract.py` stands in for the phone today. The phone's capture module (`frontend/src/asha/capture/`) has to do exactly the same steps. Port these functions one to one:

1. Scale each frame to 480 px wide and convert it to grey (`to_work`).
2. Average each row of the tummy box, and separately of the background box, into a brightness profile. Normalise each profile (`row_profile`).
3. Find each profile's vertical shift against a key frame (`profile_shift`):
   - cross-correlate over ±6 px;
   - refine to sub-pixel with a parabola;
   - take a new key frame once the shift passes 3 px (`Tracker`).
4. Signal = tummy shift − background shift, so hand shake cancels out. The background shift is sent too, so the cloud can tell how much the phone moved.

**In the cloud:** `breath.count` takes over.

1. Detrend, then band-pass 12–90/min (`bandpass`: Butterworth, zero-phase).
2. Get two independent estimates:
   - **FFT:** take the spectral peak, using a Hann window, zero-padding and parabolic interpolation (`fft_rate`).
   - **Peak counting:** count peaks at least 60/90 s apart and at least 1 std prominent, then compute rate = (peaks − 1) ÷ time between the first and last peak (`peak_rate`).
3. Apply the quality gate, in this order:

   | Check | Fails when | Refusal |
   |---|---|---|
   | Background still | background moved | `phone_moving` |
   | Clear dominant peak | no dominant peak, or fewer than 3 peaks | `weak_signal` |
   | Halves agree; estimates within 3/min | halves differ, or estimates disagree by more than 3/min | `person_moving` |

   A recording shorter than 20 s also returns `weak_signal`.
4. If every check passes, the result is:
   - `breathsPerMin`: the average of the two estimates;
   - `confidence`: dominance, discounted by disagreement (a placeholder);
   - `fastForAge`: from the WHO cut-offs. The elder threshold is still TBD, so elders always get `false`.
