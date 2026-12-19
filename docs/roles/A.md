# Member A: signals, watch list, content

This brief is for Member A and for any AI assistant working for A.

**Role:** you own everything that turns the camera and the weather into a decision:

- the breath counter, on the phone (the capture module) and in measureFn;
- consent, the "camera on · video not saved" indicator, the preflight, the live wave and the tap counter;
- the validation study;
- the cold-night watch list: four dimensions, tiers, statuses, forecast freshness, `rules.json`;
- the Hindi and medical content.

Member B owns the cloud stack, the apps and WhatsApp.

**Source files:**
- The plan: [kavach-plan-v2.pdf](../kavach-plan-v2.pdf). It became the baseline on Thu 17 (v2 §16, D5); v1, `kavach-plan.pdf`, is kept only for history.
- The contract: [SPEC.md](../SPEC.md). v2 §11's field additions apply until the D2 `spec:` commit lands (PLAN-CHANGES row 39).
- Who owns what: [SPLIT.md](../SPLIT.md)
- Departures from the plan: [PLAN-CHANGES.md](../PLAN-CHANGES.md)

**Plan check:** run the `plan-check` skill at every major step. It compares the work with plan v2 and the contest rules, and suggests improvements.

## Your files

- **Yours:** `backend/functions/measure/`, `backend/functions/watchlist/`, `frontend/src/asha/capture/`, `validation/`.
- **Both of you, together only:** `docs/SPEC.md` and `frontend/src/lib/api-types.ts`. Changes to these go in a `spec:` commit, after B agrees.
- **Everything else is B's.** That includes `template.yaml`, so ask B before adding memory or packages there.

## Already built (Sat 19, 03:30)

- **measureFn:** the counter, the quality gate and `POST /measure`. Merged, and live on the deployed stack.
- **Capture module** (`frontend/src/asha/capture/`, PR #5, merged):
  - consent, aim, preflight, the indicator, the live wave, the shake warning and retry instructions;
  - the tap counter, and `withHandCount` / `countForTriage` for verification;
  - a dev page for phone testing. See its README.
- **The camera in the ASHA app** (#13, merged Fri 17:55): the Measure screen takes the camera count, and asks for a hand count when the camera count alone would raise the triage. Checked on an iPhone.
- **Validation set 1** (Fri 18, 13:17–14:29, `camera-v1`, [session log](../../validation/session-log.md)): 8 counted readings, every one within ±1/min of the metronome (mean absolute error 0.5/min). Refusals: 4 of 12 saved readings, 7 of 15 attempts. The shaken reading was refused (1 of 1). The Fri 12:00 go/no-go passed with the first reading, at 13:21, so the camera is the main method.
- **watchlistFn** (#12, merged Fri 15:38): the cold-night list with four dimensions, tiers, statuses, forecast freshness, the demo forecast override, reasons and the route, sending one WhatsApp message per list. Points and tiers are in `backend/functions/watchlist/rules.json`, and the response shape is in SPEC (`GET /watchlist`). Row 45 records the choices the plan left open.
- **Triage rules from published guidelines** ([SPEC-TRIAGE-DRAFT.md](../SPEC-TRIAGE-DRAFT.md), row 13). B coded them in `backend/functions/visits/triage_rules.json`.
- **Hindi template text** ([TEMPLATES.md](../TEMPLATES.md)).
- **`validation/`:** turns clips and phone readings into the accuracy table, with the hand-count cross-check (`hand_bpm`) and the go/no-go verdict.
- **Tests,** all passing on Sat 19, 03:30: 36 in `validation/` (4 of them check that the phone port matches `extract.py` exactly), and 38 for watchlistFn.
- **In review:** #15, the tracker fix (`camera-v2`, row 46); #16, the README; #17, PLAN-CHANGES rows 47–53.
- **Not yet:**
  - `docs/AUDIO.md`: the audio script, first aid and copy check (row 49);
  - the accuracy chart (row 47);
  - validation sets 2–3 and the blanket rig;
  - the D2 `spec:` commit that settles SPEC §6 (row 39).

## Your schedule

Times are IST, from plan v2 §13 (p.23). "A missed checkpoint means switching to its fallback, not pushing on."

| When | You | Notes |
|---|---|---|
| Thu 8–18 (past) | Template text, triage draft, measureFn on synthetic data | Thu 18:00 checkpoint missed: no clips |
| Thu 20–23 (past) | Record 6 clips and a shaken one; tune; merge `a/measure`; start the capture module | Merged and built the capture module. Clips not recorded: see row 41 |
| Fri 8–12 (past) | Capture live against `/measure`; consent, indicator, preflight; tap counter | Done. Set 1 ran on the phone itself (row 41), not on recorded clips |
| **Fri 12:00 go/no-go** (joint, past) | A live count within ±3/min of the metronome makes the camera the main method | Passed at 13:21 with set 1's first reading (20/min, counted 20). The camera is the main method, with tap counting as the per-reading fallback |
| Fri 12–18 (past) | Live wave, retry instructions; validation recordings | Set 1 recorded (13:17–14:29); the camera added to the Measure screen (#13); watchlistFn started early (row 42) |
| Fri 18–23 (past) | watchlistFn: forecast with the demo override, dimensions, tiers, statuses, freshness, reasons, route | Handed to B early: merged Fri 15:38 (#12). Rows 47 (chart) and 49 (AUDIO.md) were planned for this slot and aren't done |
| **Fri 23:00 checkpoint** (joint, past) | Full loop: ASHA → CHO taps on WhatsApp → ASHA hears the reply, plus E2E steps 1–8 | **Missed:** steps 1–4 passed at 23:42–23:43 (#20); steps 5–8 and the WhatsApp tap move to Sat morning. P1b becomes "planned" (B's call on #19; confirm at the 9:00 sync) |
| Sat 8–14 | Validation table with refusal rate; rules config; audio script; emergency content | In row 52's order (proposed): E2E steps 5, 5b and 6 at 08:00; `docs/AUDIO.md` by 10:00, with first aid checked against the Indian First Aid Manual 2016 (row 13); step 8 once #19 is deployed; merge #15, then set 2 on `camera-v2` with the rig and 3 shaken readings; the table and the chart; set 3 only if time is left. The rules config is done (`rules.json`). Row 19's tuning is P2: don't start it |
| Sat 14–18 | Bug bash on real phones, hallway test (row 9), full E2E run of scenarios A–G | Screen-record each run (row 10). At 17:30, the status pass with B (row 53) |
| **Sat 18:00 feature freeze** | Nothing new after this | |
| Sat 18–23 | Shoot the video (both) | Before the shoot, every phone sends "Hi" to the test number again (row 48). The AWS segment uses B's recordings from the morning run (row 51) |
| Sun 8–14 | Final script, voice-over, README accuracy section and integration table (row 24) | |
| Sun 14–18 | Review the writeup | |
| Sun 18–20 (both) | Upload to YouTube (unlisted), check the link signed out, make the repo public, submit by 20:00 | The form closes at midnight |

Hours before the freeze (v2 §12): 32 against about 28 available, so the P-levels and the cut order decide what lands. Your P0 items are the live camera count with the quality gate and tap fallback, and the watch list with reasons; both are built. The camera is never cut. After the Fri 23:00 miss, P1b goes to "planned" and P2 isn't started (v2 §12).

## What you owe B (v2 §12 hand-offs)

| To B | Due | Status |
|---|---|---|
| A working `POST /measure`, the capture component and the tap counter | Fri 12:00 | Done: `/measure` live, the camera on the Measure screen (#13), run on real phones in set 1 and the #13 iPhone check |
| Watch-list output in the v2 WatchLists shape | Fri 23:00 | Done Fri 15:38 (#12); the shape is in SPEC |
| Audio script, first-aid script, UI copy check (including the draft Hindi in `capture/copy.ts` and the first aid on B's Emergency screen) | Sat ~10:00 (row 49) | Not started. Goes in `docs/AUDIO.md`; B makes the Polly clips from it |
| E2E steps 5, 5b, 6 and 8; confirm step 4 from your recording and fill the Recording column (#20) | Sat 08:00 | Steps 5, 5b and 6 don't need #19; step 8 waits for its deploy |
| Reviews: #20, then #18 (B's order; #19 is approved) | Sat morning | |

## What you need from B

- ~~The stack's `ApiUrl`~~: `https://tipjvbajgi.execute-api.ap-southeast-2.amazonaws.com` (Sydney).
- ~~Seed data with lat, lon and homeRisk~~: on main in `backend/seed/seed_demo.py`, with `Staff.availableMin`.
- ~~Merge PR #9~~: merged Fri 18.
- Merge #19 and deploy `main` before E2E step 7; then steps 7 and 9, and the results for steps 5–9 in #20.
- The Polly clips from `docs/AUDIO.md`, at about 10:00 (row 49).
- Reviews of #15, #16 and #17.
- Agreement on the rows waiting for B: 1–27 (folded into v2), 38 (B.md and SPLIT still point at v1), 39 (the D2 `spec:` commit), 41, 43, 45 (g) and 51–53.
- A budget alert on the AWS account (row 16). Nothing pushed shows it yet.
