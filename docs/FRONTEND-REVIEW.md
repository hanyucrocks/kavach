# Frontend review and plan (Sat 19 Dec, 12:00)

For A and B, and their AI assistants. A judge's review of the ASHA app, the block view and the landing page (#18), then the work from now to the 18:00 freeze.

**How it was checked:** production builds of `main` (a43113b) and `b/landing` (064bcde) in headless Chrome at 360, 390, 768 and 1440 px, with a local mock API and synthetic camera clips. No request reached the live stack. **Not checked:** a real phone, Safari, a screen reader.

## The verdict

| Criterion | Now | What holds it back |
|---|---|---|
| Idea and impact | Strong | Nothing in the frontend |
| Built on AWS | Not judged here | Shown in the video, not in the UI |
| Design and usability | Good, with gaps | The visit screen opens in the wrong place; a CHO on a phone can't see the reply buttons |
| Execution | At risk | A link or a reload can show a blank page |
| Demo video | Not shot yet | Two things on the shot list aren't in the app: the rising count and the Hindi audio |

**Keep as they are:** colour + icon + word for triage, the plain refusal messages, "seen, not safe", the honest alert status on the emergency screen, and the offline queue.

## Findings, most serious first

| # | Finding | Where | Status |
|---|---|---|---|
| 1 | **A visit opens partway down the page.** Scroll carries over from the list: opening home 2 landed 579 px down, past the patient's name and all six emergency signs | `asha/App.tsx` | Patch |
| 2 | **Ticking an emergency sign does nothing.** The card says it "opens emergency mode at once"; she must scroll to "See result" first. Plan §9 (p.14) calls these signs an auto-trigger | `Measure.tsx` | Patch |
| 3 | **Blank page** when Measure is opened by a link or a reload before the register loads (row 55) | `Measure.tsx`, `App.tsx` | Patch |
| 4 | **A CHO on a phone can't see the reply buttons.** At 390 px they sit off the right edge of a sideways-scrolling table | `cho/App.tsx` | Patch |
| 5 | **An interrupted count blames the patient.** After a call or a sleeping screen, the gate refuses the reading (good) but says "the patient moved", and it uses up one of two tries. Nothing kept the screen awake for the 60 s | capture | Fixed |
| 6 | **The camera step opened under the EMERGENCY bar**, so she had to scroll to find the picture and its Start button | capture | Fixed |
| 7 | **Instructions were printed over the camera picture**, hiding the boxes; the "still" box had no label | capture | Fixed |
| 8 | **Low contrast.** English under each capture step was 3.0:1 (needs 4.5:1). Empty checkboxes are 1.35:1 (need 3:1), so they vanish in daylight | capture, `Measure.tsx` | Fixed, patch |
| 9 | **Unfinished text on the emergency screen:** "VITE_DEMO_DIAL not set" and "Nearest 24-hour facility: planned". The patient picker sat above 108, though the call comes first | `Emergency.tsx` | Patch |
| 10 | **A dead "हिंदी में सुनें (soon)" button** in the middle of the Result screen | `Result.tsx` | Task 4 |
| 11 | **"Too dark: turn the torch on"** showed on phones with no torch button | capture | Fixed |
| 12 | **The watch list's reasons are English only** ("Lives alone", "Follow-up due") in a Hindi-first app | watchlistFn | Task 6 |
| 13 | **The landing page is about 20 screens on a laptop and 42 on a phone.** The headline doesn't say what Kavach does, and the camera count, its best idea, is more than a third of the way down | `b/landing` | Task 5 |

- **Fixed** is on A's branch `a/capture-judge-fixes`, in capture files only.
- **Patch** is [reviews/frontend-fixes-for-b.patch](reviews/frontend-fixes-for-b.patch). These are B's files, so nothing is applied; B decides.

## The plan

Order matters: set 2 is also being filmed (row 54), so the new capture screen should be in before it starts.

| # | Task | Who | By | Time |
|---|---|---|---|---|
| 1 | Merge the capture fixes | A, B reviews | before set 2 | 0.3 h |
| 2 | Apply the patch and redeploy the site | B | 14:00 | 0.5 h |
| – | New colours and looks, if B wants them (row 60) | B | 16:00, and before filming | B's call |
| 3 | Check on real phones | A + B | in the 14:00–18:00 bug bash | 0.5 h |
| 4 | Hindi audio: play the clips, or remove the button | B | 17:00 | 1 h |
| 5 | Cut the landing page | B | 17:30 | 0.7 h |
| 6 | Hindi reasons on the watch list | A, B deploys | 16:00, else drop | 0.7 h |
| 7 | Decide the "count rising" shot | A | after set 2 | 0.1 h |

If time runs short, drop 6, then 5 (leave #18 unmerged). Never drop 1–3.

### 1. Merge the capture fixes (A)
- [ ] A native speaker reads the three new Hindi lines in `capture/copy.ts`: `stillBox`, `interrupted`, `TOO_DARK_NO_TORCH`.
- [ ] `cd frontend && npm run build && npm run lint`, and `cd validation && uv run pytest -q` (39 pass).
- [ ] One full reading on the iPhone before set 2 counts. `motion.ts` hasn't changed, so this is still `camera-v2`.

### 2. Apply the patch (B)
- [ ] `git apply docs/reviews/frontend-fixes-for-b.patch` on a `b/` branch. It touches `App.tsx`, `Measure.tsx`, `Emergency.tsx`, `cho/App.tsx` and a new `ErrorBoundary.tsx`. It doesn't overlap #18 or #19.
- [ ] **Decide on finding 2.** The patch follows the plan: one tap on an emergency sign saves the visit and opens emergency mode. Nobody is alerted until a call button is tapped, but a mis-tap does save an EMERGENCY visit. The alternative is a red button that appears under the ticked sign.
- [ ] Keep the braces in the scroll effect. `scrollTo` returns a promise in current Chrome, and React calls it as a cleanup: without braces every screen goes blank.
- [ ] Build, lint, redeploy, then open `#/measure/P-024` in a private window. It should load the patient.

### 3. Check on real phones (A + B)
None of these can be tested in headless Chrome.
- [ ] Set auto-lock to 30 s and run a full count: the screen stays on.
- [ ] Call the phone at about 30 s: "The count was interrupted", no "Try 1 of 2", and the next try works. On iPhone, check the camera reopens.
- [ ] Android: the phone buzzes when the minute ends. (iPhones don't support this.)
- [ ] The block view on the CHO's phone: all three reply buttons show, and one reaches the ASHA.

### 4. Hindi audio (B)
- [ ] If the Polly clips from [AUDIO.md](AUDIO.md) are ready: play the triage clip from the button, and precache it so it works offline.
- [ ] If not by 17:00: remove the button, and say "planned" in the writeup (row 53).

### 5. Cut the landing page (B)
Deleting only; nothing new to build.
- [ ] In `landing/App.tsx`, remove `ProblemSection`, `EcosystemDiagram`, `StakeholderSection`, `DifferentiatorsSection` and `ImpactSection`, and their links in the navbar and footer.
- [ ] Take `BreathCountShowcase` out of `FeatureGrid` and place it straight after the hero.
- [ ] Replace the headline (`data/content.ts:77`). Suggested: "Before a cold night, Kavach tells the ASHA which homes to check first." Then: "At the door, her phone's camera helps count breaths. If it isn't sure, it says so."

### 6. Hindi reasons on the watch list (A)
- [ ] In watchlistFn, send each reason as Hindi and English together ("अकेले रहते हैं · Lives alone"). SPEC says reasons are "shown as written", so the contract's shape doesn't change.
- [ ] Update the tests that check the exact strings, and have a native speaker read the list.

### 7. The "count rising" shot (A)
The shot list (p.25, 0:24–0:58) has the count rising during the minute. The app shows a wave and a countdown, and the number at the end.
- **Recommended: change the shot, not the app.** Film the wave beside the metronome, then the number appearing.
- A simple running count was tried on set 1's 8 accepted readings. It was off by 10/min on average even at its best settings. Those are `camera-v1` signals with the drift from row 46, so set 2 may do better.
- Build it only if set 2 shows it within ±2 of the final count on every accepted reading, and it can land before 18:00.

## Before submitting
- The hosted app writes to the live stack. A judge who saves a RED or YELLOW visit starts a real referral and a WhatsApp alert to the team's CHO phone. Reseed the demo village on Sunday evening, and expect those messages while judging runs.
