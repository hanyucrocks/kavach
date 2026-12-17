# Plan update: product decisions of Thu 17 Dec

**Status:** proposed by A on Thu 17 Dec at 20:00 IST, for B to agree.

- The baseline stays [kavach-plan.pdf](kavach-plan.pdf).
- Each change here has a row in [PLAN-CHANGES.md](PLAN-CHANGES.md) (rows 17 to 27).
- Nothing in [SPEC.md](SPEC.md) or `frontend/src/lib/api-types.ts` changes until both members agree and a `spec:` commit applies it.

A reviewed the plan's weak points and set eleven product decisions: MVP scope, weather, risk, thresholds, the camera, ASHA workload, offline use, false alerts, unreachable homes, integrations and testing. This file compares them with the plan and the repo. It says what to build, what to label and what to leave as planned, in the time left before the Sat 18:00 feature freeze.

## The short version

- **The camera breath count stays in the MVP whatever happens.** The Fri 12:00 go/no-go no longer swaps it for tap counting. Tap counting becomes the fallback for one bad reading, and the way to confirm a count.
- **Every reading records how it was made:** method, quality, verification and consent. A camera indicator shows while filming, and video is never stored.
- **The watch list keeps four kinds of risk apart:** weather, vulnerability, current health and data uncertainty. An acute health concern always comes first.
- **No answer never counts as "safe".** New statuses, UNVERIFIED and UNREACHABLE, carry a home forward until someone sees the person.
- **Alerts come in three classes:** information, task and action. Every send happens once.
- **Integrations are labelled honestly** as implemented, simulated or planned. No API is assumed for eSanjeevani, 108 or IMD.
- **No new AWS service, Lambda or table.** The changes live in the capture module, measureFn, watchlistFn, visitsFn and two config files.
- **Cost:** before the freeze, A takes on about 6 more hours and B about 3.5 more. Both are already behind. Section 9 says what is cut to pay for it.

Kavach stays what the plan says it is (§1, p.2): the doorstep step before the health centre. It decides who to check, counts breaths, triages, and gets the CHO's answer back to the ASHA. It is not a doctor-booking or teleconsultation app. eSanjeevani does that, and Kavach doesn't connect to it (section 6).

---

## 1. Where things stand (Thu 17, 19:50 IST)

This covers pushed code only. B may have unpushed work.

| Part | Status | Evidence |
|---|---|---|
| Breath counter in measureFn: detrend, band-pass, FFT, peak counting, quality gate, `POST /measure` handler | **Built.** The 28 tests pass on synthetic signals (re-run Thu 19:50). It has **not yet seen a real clip**. It's on `a/measure`, not `main`, so it isn't deployed | `validation/tests/`; `validation/clips.csv` is empty |
| Validation harness: extract, run, metronome | Built | `validation/` |
| Phone capture module: camera, boxes, shake cancel, live wave | Not started | `frontend/src/asha/capture/` doesn't exist |
| Tap-assisted counting | Not started | |
| watchlistFn | Stub that returns 501 | `backend/functions/watchlist/app.py` |
| visitsFn, referralsFn, emergencyFn, waSendFn, waWebhookFn | Stubs that return 501 | B's functions |
| AWS stack `kavach-dev` | Deployed in Sydney, with the stubs | PR #2 |
| ReferralFlow state machine | Defined; never run | `statemachine/referral.asl.json` |
| ASHA app and CHO dashboard | Designed screens with static demo data; no API calls | `frontend/` |
| Triage rules from published guidelines | Drafted; waiting for B | [SPEC-TRIAGE-DRAFT.md](SPEC-TRIAGE-DRAFT.md), row 13 |
| Hindi WhatsApp templates | Drafted; waiting for B to submit | [TEMPLATES.md](TEMPLATES.md), row 11 |
| Simulated by design | Demo village, demo dial number, demo timers | SPEC §5 |

**Checkpoints (§13, p.16):**

- **Thu 18:00, A: missed.** No clips were recorded, so the counter hasn't been checked on real data.
- **Thu 18:00, B:** "API live and the webhook receives a reply". Nothing pushed shows this yet.

---

## 2. Camera breath count: kept and improved

Decisions 1 and 5. This is the feature the decisions protect most firmly.

### 2.1 The pipeline, step by step

| # | Step | What happens | Where | Status |
|---|---|---|---|---|
| 1 | Consent | The family agrees before the camera opens. The consent time is saved with the visit | Capture module (A) | New |
| 2 | Record | 60 s at about 30 frames/s. A "Camera on · video not saved" indicator shows. Frames are processed in memory and dropped: never written to storage, never uploaded | Capture module (A) | To build, Fri |
| 3 | Preflight | A 2-second check of light and texture before the count starts (2.2) | Capture module (A) | New |
| 4 | Motion signal | Region-of-interest tracking: a tummy box and a background box. Each frame gives a brightness profile row by row. The vertical shift comes from 1-D cross-correlation, a one-dimensional optical flow. Subtracting the background shift cancels hand shake | Capture module (A) | To build: a port of `validation/extract.py` |
| 5 | Count | Detrend, band-pass to 12–90/min, then two estimates: FFT peak and peak counting. Then the quality gate | measureFn (A) | Built; tested on synthetic data only |
| 6 | Answer or refuse | A refusal comes with a reason, and the ASHA gets a plain instruction for the retry. After 2 refusals the app offers tap counting | Capture module (A), Measure screen (B) | Retry built in the cloud; instructions and the offer are new |
| 7 | Verify | A hand count when the camera count alone would raise the triage (2.5) | Tap counter (A), triage (B) | New |

Brightness variation and dense optical flow are alternatives for step 4. We try them only if the validation clips show that vertical shift fails, for example when someone films from straight above.

### 2.2 Recording-quality checks

| Problem | Caught where | How | What the ASHA is told | Status |
|---|---|---|---|---|
| Too dark | Phone, preflight | Mean brightness of the tummy box is below a set level | Turn the torch on (the torch button is right there) | New |
| Nothing to track: blanket over the tummy, plain cloth, tummy out of frame | Phone, preflight | Little contrast in the row profile of the tummy box | Show the tummy's edge; move the blanket | New |
| Phone moving | Phone, live (new); cloud (built) | Background-box shift during recording; background motion compared with tummy motion | Hold the phone still, or rest your elbow | Cloud check built; live warning new |
| Person moving | Cloud | The first and second halves disagree, or FFT and peaks disagree | Wait until the person is calm, then retry | Built |
| Wrong angle, weak signal | Cloud | No clear dominant peak, or too few peaks | Film from the side, at about 45° | Built; the instruction is new |
| Too short | Cloud | Under 20 s | Retry | Built |

- Camera angle can't be measured directly. A framing guide on screen and the "weak signal" instruction cover it.
- The preflight reasons (`too_dark`, `nothing_to_track`) stay inside the capture module and never reach `/measure`, so the refusal reasons in the contract don't change.

### 2.3 Making the count more reliable

These are ranked by value per hour. Each one is kept only if the validation clips show it helps.

| # | Improvement | Cost | Contract change? |
|---|---|---|---|
| 1 | **Record the 6 clips tonight and run the counter.** Nothing can be tuned without real data. This is the missed Thu 18:00 checkpoint | 2 h | No |
| 2 | Tune the gate tolerances on the clips (SPEC §6 item 5). Report the refusal rate next to the accuracy: a gate that refuses everything is useless, and one that passes everything is unsafe | In the validation hours | No |
| 3 | Add a third estimate (autocorrelation) with a 2-of-3 agreement rule, and check whether the FFT locked onto a harmonic (twice the true rate) | 1 h | No: the third estimate goes in the logged metrics |
| 4 | Calibrate `confidence` so it predicts the error on the clips. Today it's a placeholder (dominance × agreement) | 0.5 h | No |
| 5 | Narrow the search band by age group, so an adult can't read 80/min | 0.5 h | No. It does depart from the plan's fixed 12–90 band |
| 6 | Pick the best strip on the phone: split the tummy box into 3 strips and send the one with the strongest motion | 1 h | No: it's still one `signal` |
| 7 | Count on the phone (port `breath.py` to TypeScript), so the camera works offline | 4 h+ | No. Planned, not in the MVP |

### 2.4 What each reading stores

Fields are added to the Visits item. Today Visits has `breathsPerMin`, `confidence`, `method` and `ts`.

| Field | Values | Meaning |
|---|---|---|
| `ts` | ISO time | Exists |
| `method` | `camera` \| `tap` | Exists |
| `breathsPerMin`, `confidence` | number | Exist. `breathsPerMin` is the count used for triage |
| `consentAt` | ISO time | New: when the family agreed to filming |
| `quality` | `PASS` \| `REFUSED` \| `NOT_USED` | New: whether the camera reading passed the gate, failed on every try, or wasn't attempted |
| `refusals` | e.g. `["phone_moving", "weak_signal"]` | New: the reasons for refused tries, in order |
| `manualBpm` | number | New: the hand count, if one was taken |
| `verification` | `UNVERIFIED` \| `CONFIRMED` \| `DISAGREED` \| `MANUAL` | New: camera only; hand count within 3/min; hand count further off; hand count only |
| `algoVersion` | e.g. `camera-v1` | New: which counter produced the number |

Only numbers and labels are stored. No frames, video or images, on the phone or in the cloud.

### 2.5 How the count may be used

- It's **experimental screening support**: a counting aid for the WHO fast-breathing method. It isn't a diagnosis or a clinically validated measurement.
- **A camera count never triggers EMERGENCY on its own.** That's already so in the triage draft (open point 3): only emergency signs or the button do.
- **The camera is never the only evidence for a referral.** When the camera count alone would raise the triage (no danger sign ticked), the app asks for a 60-second hand count.
  - The higher of the two counts sets the triage, which errs on the safe side.
  - The visit is marked `CONFIRMED` or `DISAGREED`.
  - The CHO sees both counts on the case card.
  - This rule is the team's choice, and is labelled as such.
- **Danger signs override the count.** This is unchanged.

### 2.6 The Fri 12:00 go/no-go, redefined

The plan (§6 p.7, §13, §15) switches to tap counting if there's no live count by Friday noon. Under decision 1, the camera stays in either case.

| Outcome at Fri 12:00 | What happens |
|---|---|
| A live count on a real person is within ±3/min of the metronome | The camera is the main method in the demo. Tap counting is the fallback for each reading |
| It isn't | The demo loop runs on tap counting, so nothing else waits. The camera stays in the app and in the video, labelled experimental. Camera work goes on, time-boxed to the Sat 14:00 bug bash. The validation table reports whatever the camera achieves, refusals included |
| Never | Remove the camera from the app, or claim accuracy the table doesn't show |

---

## 3. Watch list: four separate risk dimensions

Decisions 2, 3, 4 and 6. All of this is inside watchlistFn (A), which can already read People, Visits and Staff (`template.yaml`).

### 3.1 The four dimensions

| Dimension | Inputs | Source | What it does |
|---|---|---|---|
| **Environment** | Tomorrow's minimum temperature at the village | Open-Meteo (A builds it). IMD warnings are planned, with no API assumed | Decides whether a list is made (10°C or lower, §7 p.8) and sets the cold multiplier |
| **Vulnerability** | The person: age band, chronic breathing illness, heart disease. The household: shelter, warm bedding and clothes, heating and its safety, outdoor exposure, caregiver | People and `homeRisk`: seed data in the demo; the ASHA records it at registration later | Points, times the cold multiplier |
| **Health now** | Fast breathing or a danger sign in the last 7 days; an open referral or a follow-up due; last triage RED or YELLOW | Visits, Referrals | Puts the person in tier 1 |
| **Uncertainty** | Not seen for 7+ days; household details missing; last attempt UNREACHABLE; last reading refused or the counts disagreed; forecast stale or missing | Visits, People, the forecast call | Adds a "check" reason and a few points. **It never lowers priority** |

Each item shows the four sub-scores separately, with plain reasons. No single number hides why a home is on the list.

### 3.2 The order of the list

1. **Emergencies never wait for the list** (§9). This is unchanged.
2. **Tier 1, acute health concern.** These people are always on the list and always first, whatever their vulnerability score. They're ordered by last triage (RED, then YELLOW), then by walking. If tier 1 alone overruns the ASHA's time, it is still listed in full, and the CHO sees it flagged as over budget.
3. **Tier 2, everyone else.** They're ranked by (vulnerability × cold + uncertainty) per minute of walking, until the time budget is used. This is the plan's greedy route.
4. **Homes that don't fit** are shown on the CHO dashboard as "not covered tonight". That's information, not a WhatsApp task.

This is how a general vulnerability score can never push an acute case down the list.

### 3.3 Household factors

The starting weights are the team's choice, labelled as such.

| Factor | Field | Points | Source |
|---|---|---|---|
| Kutcha or temporary shelter | `homeRisk.shelter` | +2 | Team's choice |
| No warm bedding or warm clothes | `homeRisk.warmBedding` | +2 | Team's choice |
| Heats with an open fire, coal or wood in a closed room | `homeRisk.heating` = `unsafe` | +2 | Delhi DGHS advisory (plan p.11). This replaces the plan's "burns fuel indoors" factor |
| Outdoor exposure (sleeps outside, works outside at night) | `homeRisk.outdoorExposure` | +2 | Team's choice |
| Lives alone, or no one to look after them | `livesAlone`, `homeRisk.caregiver` | +3, counted once | Plan §7 ("lives alone"), widened |

The plan's age, illness and "not visited" points (§7, p.8) stay. The cold multiplier stays at ×1.0, ×1.3 and ×1.6.

### 3.4 Weather source and freshness

- Each list stores `forecast: {source, fetchedAt, place, simulated}`.
- The app shows, for example: "Minimum 5°C. Open-Meteo, fetched 18:00 today, for the village centre. Inside a home it can be colder." The Open-Meteo credit is required anyway (§15).
- **No forecast is not a warm night.** If Open-Meteo fails after retries, a tier-1-only list is made, labelled "forecast unavailable".
- **Demo override.** When `DEMO_MODE` is on, a direct invoke can pass a forecast temperature. The app then labels the list "Simulated forecast (demo)". Filming then doesn't depend on Saturday night being cold.

### 3.5 Rules live in config files, each with a source

- `backend/functions/watchlist/rules.json` holds the points, tiers, multiplier and trigger temperature. Each rule carries a `source`: a guideline, or "team's choice".
- The triage thresholds and danger signs from [SPEC-TRIAGE-DRAFT.md](SPEC-TRIAGE-DRAFT.md) go in one JSON file. measureFn, visitsFn and the app's offline mirror all read that file, so the three can't drift apart, and a clinician could review it in one place. B and A agree where the file lives.
- None of this invents a medical threshold. The triage numbers come from published guidelines (row 13). Watch-list points and SLA hours are risk-ranking choices, and the app and writeup say so.
- In the app and writeup, the words keep three things apart:
  - **screening:** the watch list and the count;
  - **monitoring:** the 48-hour follow-up;
  - **diagnosis:** only the CHO or a doctor; never Kavach.

---

## 4. Household statuses

Decision 9.

Every person on a list has a check status. GET `/watchlist` works it out from Visits, so no new table is needed.

| Status | Meaning |
|---|---|
| `UNVERIFIED` | On the list, with no visit recorded yet. This is the default. **It does not mean safe** |
| `VERIFIED` | Seen by the ASHA, and a visit with a triage was saved. It means "seen", not "safe": the triage says how they are |
| `UNREACHABLE` | The ASHA tried but couldn't see the person: nobody home, refused, or other. `attempts` counts the tries |

**Rules:**

- **No response never means safe.** UNVERIFIED and UNREACHABLE people carry over to the next list, with an uncertainty reason.
- **Repeat attempts.** An UNREACHABLE person stays on the ASHA's list as "try again", with the attempt count.
- **Caregiver.** The "Couldn't reach" screen asks whether a caregiver or neighbour was asked (yes or no). Storing caregiver contacts, with consent, is planned. Kavach doesn't message families: WhatsApp goes to staff only (privacy rule).
- **Escalation by risk.**
  - Tier 1: if the person is UNREACHABLE after 2 attempts, or still UNVERIFIED at noon the day after the list, they appear on the CHO dashboard as "unreached, high risk".
  - Tier 2: the person carries over to the next list.
  - Escalating unreached people over WhatsApp is planned. It needs another template.
- **One home, one tap.** "Couldn't reach" is a per-household button on the watch list. It records an `UNREACHABLE` visit for each person in that home who is on the list.

---

## 5. Alerts: fewer, once, and the right kind

Decision 8.

| Class | Examples | Channel | Rule |
|---|---|---|---|
| **Information** | Tonight's forecast; homes not covered; forecast unavailable | App and dashboard only | Never a push message |
| **Task** | The watch list to the ASHA; a follow-up due | One WhatsApp template per ASHA per night, and one per referral | Sent once: watchlistFn checks `waSentAt` before sending |
| **Action** | Case alert to the CHO; SLA escalation to the block officer; emergency | WhatsApp at once | One ReferralFlow execution per visit; one open emergency per person |

- **Alerts need combined evidence.** A case alert to the CHO only comes from a visit with triage YELLOW or above. Weather or vulnerability alone never pages anyone. The watch list goes out only on cold nights, and it combines all four dimensions.
- **Each send has an idempotency key** (repeating it changes nothing):
  - incoming webhook messages are de-duplicated by WaEvents (exists);
  - the watch list by `waSentAt` on the `villageDate` item;
  - referrals by naming the Step Functions execution after the `visitId`, because Standard workflows won't start a second execution under the same name;
  - emergencies by reusing the open emergency for the same person.
- **Escalation stays as planned:** SLA timeout to the block officer (§8). Unreached high-risk people go to the dashboard (section 4).

---

## 6. Integrations: implemented, simulated, planned

Decision 10. Every outside service sits behind one function, so swapping it changes one place. This table goes in the README and the writeup.

| Integration | In code | MVP | Label |
|---|---|---|---|
| WhatsApp messages | `send_whatsapp()` in waSendFn | Meta Cloud API, free test number, 5 verified phones | Being built (B). "Implemented" only once a template arrives on a real phone |
| AWS End User Messaging Social | The same function | — | Planned. The account is now on the Paid plan (row 16), so it is possible, but switching costs B time |
| Weather forecast | `get_forecast()` in watchlistFn | Open-Meteo | To build (A) |
| Official cold-wave warnings (IMD) | `get_forecast()` | — | Planned. No public API is assumed |
| Ambulance: 108, 102, 112 | The phone's own dialer | Dummy number in demo mode | Simulated in the demo. There's no ambulance API, and none is assumed |
| eSanjeevani | None. The CHO uses it outside Kavach | The CHO answers with reply buttons | Not integrated. A planned adapter would let the CHO record "teleconsult booked" by hand. No API is assumed |
| Hospital arrival | The 2-hour "Reached hospital?" check | The ASHA answers | Manual confirmation |
| Route to a facility | Amazon Location Service | — | Cut (§12 cut order #2); planned |
| Hindi audio | Polly to S3 | Clips generated in advance | To build |
| Household register | People table | 30 seeded demo households, labelled demo | Simulated |

---

## 7. Offline, and households without phones

Decision 7.

- **Households never need a phone.** The ASHA brings Kavach to the door. That's already the plan's design. Registration is ASHA-assisted: the demo village is seeded, and an in-app "add household" form is planned.
- **Works offline in the MVP (plan §4, B):**
  - the danger-sign checklist and triage, mirrored in the app;
  - emergency mode and the dial buttons;
  - tap counting (new);
  - saving visits to the send-when-online queue.
- **Needs a connection:**
  - the camera count, because counting runs in measureFn. Counting on the phone is planned (2.3 #7);
  - refreshing the watch list;
  - WhatsApp.

  The app says so when the phone is offline, and offers tap counting instead.
- **The send-when-online queue leaves the cut order.** Today it's cut #3, to become a plain retry button. Decision 7 makes it core.
- **SMS, IVR and missed-call workflows** are future work. SMS needs TRAI DLT registration (§1).

---

## 8. ASHA workload

Decision 6.

| | Status |
|---|---|
| The list is ranked by urgency, fits a time budget, and groups nearby homes through the walking route | In the plan (§7) |
| Emergencies skip every queue | In the plan (§9) |
| Each ASHA's time budget comes from `Staff.availableMin`: 180 by default, 0 when away. With 0, her list goes to the CHO as "not covered" | New, A, 0.5 h |
| Tier 1 always first; overflow shown to the CHO | New (section 3.2) |
| Workload tile on the dashboard per ASHA: homes tonight, follow-ups, unreached | P2, B, 0.5 h |
| Reassigning tasks to another ASHA | Planned. In the MVP the CHO sees what isn't covered and arranges cover by phone |

**Gap in the original plan:** People has no location, so watchlistFn can't compute `walkMin`. The demo seed needs a `lat` and `lon` per household (made-up points around a village centre, labelled demo). Walking time is straight-line distance at walking pace, an assumption the app labels.

---

## 9. Scope, priorities and hours

Decision 1: keep the MVP focused.

### 9.1 Priorities

| | What | Who |
|---|---|---|
| **P0: the demo loop** | Camera count live, with the quality gate and retry; tap counting as the fallback | A |
| | Danger signs and triage | B |
| | Case card to the CHO on WhatsApp, the CHO's tap, the reply to the ASHA | B |
| | Watch list with reasons | A, shown by B |
| | Emergency mode | B |
| **P1: the decisions, cheap and visible** | Consent step, camera indicator, light and texture preflight | A |
| | Measurement record (2.4); verification rule (2.5) | A and B |
| | Watch list: four dimensions, tier 1, freshness label, demo override, `rules.json`, unit tests | A |
| | UNVERIFIED and UNREACHABLE; the "Couldn't reach" button; the dashboard "unreached, high risk" list | A and B |
| | Alert classes and idempotency keys | A and B |
| | Validation table with the refusal rate | A |
| | The E2E scenario, run at the checkpoints (section 12) | Both |
| | The integration table and the wording rules (sections 6 and 13). These are docs, so they can be written after the freeze | Both |
| **P2: only if ahead** | Counter improvements 2.3 #3–#6 | A |
| | Dashboard workload tile | B |
| | Automated API smoke test | Both |
| **Planned (in the writeup, not built)** | Counting on the phone, task reassignment, registration form, caregiver contacts, IMD and eSanjeevani adapters, WhatsApp escalation of unreached homes, SMS, IVR and missed calls, AWS End User Messaging Social | — |

### 9.2 Hours

These are rough estimates.

| | A | B |
|---|---|---|
| New P1 work | Consent, indicator and preflight 1.5 · tap counter 1.5 · watch-list dimensions, tiers, statuses, freshness and override 1.5 · rules config 0.5 · E2E scenario and tests 1 = **6 h** | Visits fields and outcome 0.5 · "Couldn't reach" and list status on screen 1: 1 · verification step on the result screen 0.5 · idempotency 0.5 · dashboard lists 1 = **3.5 h** |
| Freed | Doctor outreach, 2 h (row 13 replaces it) | Nearest-facility route (cut #2), about 1 h · audio on CHO replies (cut #3 below), about 1 h |
| Net | **+4 h** | **+1.5 h** |

A was already short. A's work before the freeze comes to about 30 h, against about 25 working hours. The gap closes if:

- the tap counter and the preflight reuse the capture module's timer and canvas;
- the counter improvements wait until the clips show they're needed;
- validation stops at 30 clips (row 12).

If the Fri 23:00 checkpoint is missed, P2 goes first, then the cut order below.

### 9.3 Cut order, revised

The plan's list (§12, p.15) becomes:

1. Voice notes on WhatsApp. Already a stretch. **Apply now.**
2. Nearest 24-hour facility route in emergency mode. Keep the call buttons and alerts. **Apply now:** B is behind.
3. Hindi audio on CHO replies becomes text only. Keep audio for results and first aid.
4. The P2 items.

The send-when-online queue is no longer on this list (section 7). The camera is never on it (section 2.6).

---

## 10. Contract changes for B to agree

All are additions. The one exception: `Visit.triage` becomes optional when the outcome is `UNREACHABLE`. Proposal: put them in the same `spec:` commit as the triage draft.

| Where | Change |
|---|---|
| People | Add `lat` and `lon`. Settle the TBD `homeRisk` as `{shelter: "pucca" \| "kutcha" \| "temporary", warmBedding: boolean, heating: "none" \| "safe" \| "unsafe", outdoorExposure: boolean, caregiver: boolean, recordedAt}` |
| Staff | Add `availableMin`, the ASHA's time budget in minutes (default 180) |
| Visits | Add `outcome: "SEEN" \| "UNREACHABLE"`, `attemptNote`, `caregiverAsked`, and the measurement fields in 2.4. `triage` becomes optional when `outcome` is `UNREACHABLE` |
| WatchLists | Add `forecast: {source, fetchedAt, place, simulated}` and `uncovered[]`. Each item gets `tier: 1 \| 2`, `dimensions: {environment, vulnerability, health, uncertainty}`, `status` and `attempts`. `status` and `attempts` are worked out when the list is read |
| `POST /measure` | No change. Preflight reasons stay on the phone, and the third estimate goes in the logs |
| ReferralFlow | Execution name = `visitId` |

---

## 11. Schedule to the freeze

Times are IST.

| When | A | B (proposed additions only; the rest is as in B's brief) |
|---|---|---|
| Thu 20–23 | Record the 6 clips and a shaken one. Extract, run, tune. **Merge `a/measure` to `main`** so B can redeploy `/measure`. Start the capture module | Apply cuts #1 and #2 |
| Fri 8–12 | Capture module live against `/measure`; consent, indicator, preflight; tap counter | Measure screen hosts A's capture and tap components; Visits fields |
| **Fri 12:00** | **Go/no-go, as redefined in 2.6** | |
| Fri 12–18 | Live wave and retry instructions; validation recordings; counter improvement #3 if the clips show harmonic errors | Case card shows the count, the method and the verification; referral idempotency |
| Fri 18–23 | watchlistFn with dimensions, tiers, statuses, freshness, override and `rules.json`; hand to B by 23:00 | "Couldn't reach" button; screen 1 shows status, tier and the forecast label |
| **Fri 23:00** | **Full loop, and the E2E scenario steps 1–8 (section 12)** | |
| Sat 8–14 | Validation table with the refusal rate; triage rules config; audio script; emergency content; E2E scenario doc | Dashboard lists: "unreached, high risk" and "not covered"; the queue stays |
| Sat 14–18 | Bug bash, hallway test (row 9), full E2E run | The same |
| **Sat 18:00** | **Feature freeze** | |
| After the freeze | README: accuracy table, integration table, wording | Writeup, with the same tables |

---

## 12. End-to-end test

Decision 11. The plan's approach stays: joint checkpoints, then a bug bash on real phones. This adds one written scenario that covers the whole winter workflow. It's run at Fri 23:00 and again in Saturday's bug bash, with a screen recording each time (row 10).

| # | Step | Expected | How it's checked |
|---|---|---|---|
| 1 | Seed the demo village (row 15) | 30 households with location and `homeRisk`, labelled demo | Script |
| 2 | Run watchlistFn with the forecast set to 5°C (demo override) | A list with tier 1 first, four sub-scores, reasons, all `UNVERIFIED`, and "Simulated forecast" shown | pytest for scoring and tiers; manual check in the app |
| 3 | Run it again | No second WhatsApp message | `waSentAt`; check the phone |
| 4 | The ASHA's WhatsApp | The list arrives once, for the right ASHA | Real phone |
| 5 | Home 1: consent, a shaken reading, a retry, a count, a danger sign | Refusal with an instruction, then a count; RED; the visit stores the method, quality, refusals and verification | Real phone; DynamoDB item |
| 6 | Home 2: "Couldn't reach" | `UNREACHABLE`, attempt 1. On the next list it's back with a "check" reason, not marked safe | App; next list |
| 7 | Case to the CHO, who taps "Aaj laayein" | Step Functions resumes, and the ASHA gets the reply in Hindi | Two phones; Step Functions graph |
| 8 | Second case, no CHO reply | The block officer is alerted after 1 minute (demo) | Phone; graph |
| 9 | 2 minutes later | The follow-up reminder arrives once | Phone |
| 10 | Emergency sign ticked | Full-screen mode, DEMO dialer, the CHO and officer alerted once | Phone; DEMO banner visible |
| 11 | Phone offline: tap count and save | Saved to the queue, sent when back online | Airplane mode |

---

## 13. What we say, and what we never say

This applies to the app, the README, the writeup and the video.

**Say:**

- "Experimental camera count: a counting aid for screening, not a diagnosis."
- "Tested on 2 adults (the team) and a hand-driven rig; not on children" (row 12).
- "Rules from published guidelines, not reviewed by a clinician" (row 13).
- Label every simulated part: the demo village, the forecast override, the dial number, the Meta test number.
- Label every planned part as planned.

**Never say:**

- "accurate" or "clinically validated";
- "diagnoses pneumonia";
- "integrated with eSanjeevani" or "integrated with 108";
- "works offline", without saying which parts;
- any accuracy figure the validation table doesn't show.

---

## 14. Open points for B

1. Do you agree to the contract additions in section 10, in the same `spec:` commit as the triage draft?
2. Do you agree to the redefined Fri 12:00 go/no-go (2.6)? It's a joint checkpoint.
3. Do you agree to the verification rule (2.5)? It adds a 60-second hand count to the result screen, only when the camera count alone raises the triage.
4. Should the send-when-online queue come off the cut order (section 7)?
5. Can the seed data carry `lat`, `lon` and `homeRisk` per household (section 8)?
6. Which of your P1 items fit, given where you are? The ones that don't go to "planned" in the writeup, not into the code half-done.
7. Where should the shared triage rules file live, so visitsFn and the app both read it (3.5)?

## After B agrees

- **A and B together:** one `spec:` commit with section 10 and the triage draft.
- **A:** update `docs/roles/A.md` with section 11, and mark rows 17–27 agreed.
- **B:** update `docs/roles/B.md`.
- **Both:** move the integration table (section 6) and the wording rules (section 13) into the README once things are built, and change each label as it becomes true.
