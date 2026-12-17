# Member A: signals, watch list, content

This brief is for Member A and for any AI assistant working for A.

**Role:** you own everything that turns the camera and the weather into a decision:

- the breath counter, on the phone and in measureFn;
- the quality gate and the live wave;
- the validation study;
- the cold-night watch list;
- the Hindi and medical content.

Member B owns the cloud stack, the apps and WhatsApp.

**Source files:**
- The plan: [kavach-plan.pdf](../kavach-plan.pdf)
- The contract: [SPEC.md](../SPEC.md)
- Who owns what: [SPLIT.md](../SPLIT.md)
- Departures from the plan: [PLAN-CHANGES.md](../PLAN-CHANGES.md)

**Plan check:** run the `plan-check` skill at every major step. It compares the work with the plan and the contest rules, and suggests improvements.

## Your files

- **Yours:** `backend/functions/measure/`, `backend/functions/watchlist/`, `frontend/src/asha/capture/`, `validation/`.
- **Both of you, together only:** `docs/SPEC.md` and `frontend/src/lib/api-types.ts`. Changes to these go in a `spec:` commit, after B agrees.
- **Everything else is B's.** That includes `template.yaml`, so ask B before adding memory or packages there.

## Already built

- **measureFn** (branch `a/measure`): the counter, the quality gate and the `POST /measure` handler.
- **`validation/`:** turns clips into signals and reports the error, as described in `validation/README.md`.
- **Tests:** 28, all passing on synthetic data. Real clips haven't been run yet.

## Your schedule

Times are IST, from plan §13 (p.16). "A missed checkpoint means switching to its fallback, not pushing on."

| When | You | Notes |
|---|---|---|
| Thu 8–10 | Hindi template text; API contract; record 6 adult test clips (metronome 15/25/35/45) | B can't submit templates without the text |
| Thu 10–18 | measureFn on the recorded clips | `uv run extract.py`, then `uv run run.py --plot` |
| **Thu 18:00 checkpoint** | Counter within ±3/min on all 6 clips | Then merge `a/measure` to `main` |
| Thu 18–23 | Phone motion-capture module in `frontend/src/asha/capture/` | Port `validation/extract.py` step for step |
| Fri 8–12 | Phone → `/measure` working live | At 12:00, hand B `/measure` and the capture component |
| **Fri 12:00 go/no-go** (joint) | A live count on a real person | If it fails: tap-assisted counting |
| Fri 12–18 | Live wave, retry messages; start the validation recordings | 30+ recordings, protocol in §14 |
| Fri 18–23 | watchlistFn: forecast, scoring, route, reasons | Hand to B by 23:00 |
| **Fri 23:00 checkpoint** (joint) | Full loop: ASHA → CHO taps on WhatsApp → ASHA hears the reply | |
| Sat 8–14 | Scheduler and WhatsApp watch list; Polly clips; emergency content; validation table; outreach | If PLAN-CHANGES row 1 is agreed: the scheduler check, Polly generation and sends move to B, and you write the audio script. Row 3 moves the doctor sign-off to Friday morning |
| Sat 14–18 | Bug bash on real phones | Include the hallway test (PLAN-CHANGES row 9) |
| **Sat 18:00 feature freeze** | Nothing new after this | |
| Sat 18–23 | Shoot the video (both) | Open the 24-hour WhatsApp windows first |
| Sun 8–14 | Final script, voice-over, README accuracy section | Architecture section goes to B if row 1 is agreed |
| Sun 14–18 | Review the writeup | |
| Sun 18–20 (both) | Upload to YouTube (unlisted), check the link signed out, make the repo public, submit by 20:00 | The form closes at midnight |

## What you owe B

| To B | Due |
|---|---|
| Hindi text for the 6 WhatsApp templates | Thu 8 AM (late) |
| A working `POST /measure` and the capture component | Fri 12:00 |
| Triage and emergency rules, checked by a doctor | Fri morning |
| Watch-list items in the WatchLists shape | Fri 23:00 |
| Other Hindi text: audio script, UI copy check | Sat morning |

## What you need from B

- ~~The deployed stack and its `ApiUrl`.~~ Done on Thu 17, in Sydney: `https://tipjvbajgi.execute-api.ap-southeast-2.amazonaws.com`. `/measure` goes live after `a/measure` merges and B redeploys.
- Agreement on PLAN-CHANGES rows 1, 2 and 9–16. Row 13 replaces row 3.
- A budget alert on the AWS account (row 16).
