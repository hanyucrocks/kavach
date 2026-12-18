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

## Already built (Fri 18, 09:00)

- **measureFn:** the counter, the quality gate and `POST /measure`. Merged, and live on the deployed stack.
- **Capture module** (`frontend/src/asha/capture/`, PR #5, merged):
  - consent, aim, preflight, the indicator, the live wave, the shake warning and retry instructions;
  - the tap counter, and `withHandCount` / `countForTriage` for verification;
  - a dev page for phone testing. See its README.
- **Triage rules from published guidelines** ([SPEC-TRIAGE-DRAFT.md](../SPEC-TRIAGE-DRAFT.md), row 13). B coded them in `backend/functions/visits/triage_rules.json`.
- **Hindi template text** ([TEMPLATES.md](../TEMPLATES.md)).
- **`validation/`:** turns clips and phone readings into the accuracy table, with the hand-count cross-check (`hand_bpm`) and the go/no-go verdict.
- **Tests:** 36 in `validation/`, all passing. 4 of them check that the phone port matches `extract.py` exactly.
- **Not yet:**
  - a single real clip or phone reading;
  - a run on a real phone;
  - watchlistFn, which is still a stub.

## Your schedule

Times are IST, from plan v2 §13 (p.23). "A missed checkpoint means switching to its fallback, not pushing on."

| When | You | Notes |
|---|---|---|
| Thu 8–18 (past) | Template text, triage draft, measureFn on synthetic data | Thu 18:00 checkpoint missed: no clips |
| Thu 20–23 (past) | Record 6 clips and a shaken one; tune; merge `a/measure`; start the capture module | Merged and built the capture module. Clips not recorded: see row 41 |
| Fri 8–12 | Capture live against `/measure`; consent, indicator, preflight; tap counter | Code is done; run it on a real phone. Phone testing needs B's PR #9 (`/api` proxy) |
| **Fri 12:00 go/no-go** (joint) | A live count within ±3/min of the metronome makes the camera the main method | If it fails: the demo loop runs on tap counting; the camera stays in the app and video, labelled experimental; camera work continues until Sat 14:00. Never remove the camera (v2 §6) |
| Fri 12–18 | Live wave, retry instructions (both done); validation recordings | Protocol in `validation/README.md`. Row 42 proposes starting watchlistFn at about 14:00 |
| Fri 18–23 | watchlistFn: forecast with the demo override, dimensions, tiers, statuses, freshness, reasons, route | Hand to B by 23:00, in the v2 WatchLists shape (row 39) |
| **Fri 23:00 checkpoint** (joint) | Full loop: ASHA → CHO taps on WhatsApp → ASHA hears the reply, plus E2E steps 1–8 | Pass → P1b on Saturday; miss → P1b becomes "planned" |
| Sat 8–14 | Validation table with refusal rate; rules config; audio script; emergency content | First aid from the Indian First Aid Manual 2016 (row 13) |
| Sat 14–18 | Bug bash on real phones, hallway test (row 9), full E2E run of scenarios A–G | Screen-record each run (row 10) |
| **Sat 18:00 feature freeze** | Nothing new after this | |
| Sat 18–23 | Shoot the video (both) | Open the 24-hour WhatsApp windows first |
| Sun 8–14 | Final script, voice-over, README accuracy section and integration table (row 24) | |
| Sun 14–18 | Review the writeup | |
| Sun 18–20 (both) | Upload to YouTube (unlisted), check the link signed out, make the repo public, submit by 20:00 | The form closes at midnight |

Hours before the freeze (v2 §12): 32 against about 28 available, so the P-levels and the cut order decide what lands. Your P0 items are the live camera count with the quality gate and tap fallback, and the watch list with reasons. The camera is never cut.

## What you owe B (v2 §12 hand-offs)

| To B | Due | Status |
|---|---|---|
| A working `POST /measure`, the capture component and the tap counter | Fri 12:00 | Merged; `/measure` live. A real-phone run is still to do |
| Watch-list output in the v2 WatchLists shape | Fri 23:00 | Not started; needs the shape agreed (row 39) |
| Audio script, first-aid script, UI copy check (including the draft Hindi in `capture/copy.ts`) | Sat morning | Not started |

## What you need from B

- ~~The stack's `ApiUrl`~~: `https://tipjvbajgi.execute-api.ap-southeast-2.amazonaws.com` (Sydney).
- ~~Seed data with lat, lon and homeRisk~~: on main in `backend/seed/seed_demo.py`, with `Staff.availableMin`.
- Merge PR #9. The deployed CORS no longer allows the laptop's Wi-Fi address, so phone testing goes through its `/api` proxy.
- Agreement on PLAN-CHANGES rows 1–27 (folded into v2) and on the D2 `spec:` commit (row 39).
- A budget alert on the AWS account (row 16).
