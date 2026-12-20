# Capture module: the camera breath count on the phone

Owner: Member A. This is the phone half of the breath counter, following plan v2 section 6. measureFn is the cloud half. The Measure screen (`src/asha/screens/Measure.tsx`) hosts it: the camera count first, a 60 s hand count when the camera count alone would raise the triage, and a typed hand count as the fallback. The Result screen shows how the count was made.

## What it does

1. **Consent.** The family agrees before the camera opens, and the time is kept as `consentAt`. Saying no leads straight to counting by hand.
2. **Aim.** The ASHA films from the side and taps the top edge of the tummy. That sets the tummy box. The background box is picked automatically: the most textured spot clear of the tummy.
3. **Preflight.** Before counting starts, the app checks the light and the texture. If something's wrong, it says what to fix: turn the torch on (only where the browser can switch it), show the tummy's edge, or keep the bed in the picture. A "start anyway" button is always there.
4. **Count.**
   - A 2 s "hold still" lead-in, then 60 s.
   - A "Camera on · video not saved" indicator shows throughout.
   - A live wave shows the breathing.
   - A warning appears if the phone moves.
   - The screen is kept on (`wake-lock.ts`).
   - If no frame arrives for 2 s (a call, another app, a sleeping screen), the count stops and says it was interrupted. Nothing is sent, and it doesn't count as a refusal. Cut from set 1's 8 accepted readings, a 2 s hole moved no count by more than 1/min; at 3 s one was refused.
   - The camera turns off the moment counting ends.
5. **POST /measure.** The request is numbers only, about 1,800 of them. A refusal comes back as a plain instruction. After 2 refusals, or with no camera or no internet, the ASHA counts by hand.

Frames are drawn to a small canvas, the two boxes are read back as grey levels, and the frame is dropped. Nothing records, stores or uploads video.

## Using it (B)

```tsx
import { BreathCapture, TapCounter, countForTriage, withHandCount, type CaptureOutcome } from "@/asha/capture"

<BreathCapture personId={person.personId} ageGroup={person.ageGroup} onDone={(o: CaptureOutcome) => save(o)} />
```

- **`onDone`** fires once, with a `CaptureOutcome`. Its fields are v2 section 11's Visit additions:

  | Field | Meaning |
  |---|---|
  | `method` | `camera` or `tap` |
  | `breathsPerMin` | The count |
  | `confidence`, `estimates` | From measureFn |
  | `consentAt` | When the family agreed to filming |
  | `quality` | `PASS`, `REFUSED` or `NOT_USED` |
  | `refusals` | The refusal reasons, in order |
  | `verification` | `UNVERIFIED`, `CONFIRMED`, `DISAGREED` or `MANUAL` |
  | `algoVersion` | Which counter produced the number |

- **`measure`** is optional. It defaults to `POST {VITE_API_URL}/measure`; pass your own function to route the call through your API client.
- **Verification (v2 section 6).** When the camera count alone would raise the triage (no danger sign ticked), show `<TapCounter onDone={(n) => setOutcome(withHandCount(outcome, n))} />`. Then triage on both counts with `triageOf()` in `src/lib/outbox.ts`: the count that gives the worse triage is used, so a slow hand count isn't hidden by a higher camera count. The case card shows both `breathsPerMin` and `manualBpm`.
- **Copy for your own screens:** `REFUSAL_HELP` and `COPY`.

## Testing on a phone (A)

```sh
cd frontend && npm run dev          # with VITE_API_URL in .env.local once /measure is deployed
```

1. Open `https://<laptop-ip>:5173/src/asha/capture/dev.html` on the phone, and accept the certificate warning.
2. The dev page runs a full reading and shows the outcome. **Save signal** downloads the request body as `p<time>_<rate>.json`.
3. Copy that file into `validation/signals/` and run `uv run run.py`. Phone readings then join the accuracy table, with the true rate read from the file name.

The dev page is served only by the dev server. The production build doesn't include it.

## Keeping it in step with the validation study

`motion.ts` is a step-for-step port of `validation/extract.py`, so accuracy measured on the recorded clips carries over to phones. `validation/tests/test_capture_parity.py` runs both on the same inputs: grey levels, tracking with re-keying (on a textured box and on a smooth wall), resampling and trimming. It needs Node 23.6+.

Both score each candidate shift by **normalised correlation** (`camera-v2`, PLAN-CHANGES row 46). Up to set 1, `camera-v1` used a raw dot product: on a smooth background such as a plain wall it drifted 6 px a frame while nothing moved, which set off the "hold it still" warning on still phones. `validation/tests/test_extract.py` has two tests that fail on that scoring.

```sh
cd validation && uv run pytest -q
```

The preflight thresholds in `preflight.ts` (`DARK_MEAN`, `FLAT_STD`, `SHAKE_PX`) are starting guesses for the signal, not medical thresholds. Tune them on the validation clips, like the constants in `breath.py`.

## Verified so far, and not

- **Verified:**
  - parity with `extract.py` (4 tests);
  - `npm run build` and `npm run lint`;
  - a headless-Chrome run of the dev page with Chrome's fake camera: consent → aim → 62 s recording → real `breath.py` counter → refusal instruction → retry → second refusal → hand count → outcome. There were no console errors, and the camera was off after counting.
  - a headless-Chrome run of the **Measure screen** with the fake camera and a mocked API (Fri 18): consent → aim → 60 s → a camera count of 54 for a 2–12 month child → the screen asks for a hand count → 53 taps → `CONFIRMED` → the queued visit carries `consentAt`, `quality`, `refusals`, `verification`, `manualBpm` and `algoVersion`; YELLOW, with the referral not held.
  - a count on a real person (iPhone, dev page): validation set 1, Fri 18 (`validation/session-log.md`).
- **Not verified yet:**
  - the Measure screen on a real phone (it was tested there only through the dev page);
  - the wake lock, an incoming call and the end-of-count buzz on a real phone (headless Chrome only);
  - Android.
- **Hindi copy** in `copy.ts`: checked in Saturday's UI copy check (PLAN-CHANGES row 49, Sat 19 Dec), except three lines added after it: `stillBox`, `interrupted` and `TOO_DARK_NO_TORCH`.
