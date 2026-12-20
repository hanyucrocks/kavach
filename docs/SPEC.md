# Kavach build spec

What both members build against. Extracted from `docs/kavach-plan.pdf` (sections 6, 10, 11 and the demo-mode notes in 2, 8 and 9). Freeze at 9 AM on Day 1 (Thu 17 Dec).
Anything the plan does not define is marked **TBD** and listed in [section 6](#6-to-decide-at-the-9-am-freeze). Do not fill a TBD in code without agreeing it first.

1. [API contract](#1-api-contract)
2. [DynamoDB tables](#2-dynamodb-tables)
3. [Triage rules and thresholds](#3-triage-rules-and-thresholds)
4. [WhatsApp templates and button payloads](#4-whatsapp-templates-and-button-payloads)
5. [Demo-mode values](#5-demo-mode-values)
6. [To decide at the 9 AM freeze](#6-to-decide-at-the-9-am-freeze)

---

## 1. API contract

API Gateway HTTP API → Lambda (Python). Owner A = signals, watch list; owner B = app, cloud, WhatsApp.

| Method and path | Lambda | Owner | Purpose |
|---|---|---|---|
| `POST /measure` | measureFn | A | Motion signal in → breaths/min, confidence, or a retry reason |
| `GET /watchlist?village=&date=` | watchlistFn | A | Tonight's ranked list with reasons |
| `GET /people?village=` | visitsFn¹ | B | Household register for the ASHA app |
| `POST /visits` | visitsFn | B | Save visit and triage; starts ReferralFlow on RED or YELLOW |
| `GET /referrals?status=PENDING_CHO` | referralsFn | B | Dashboard list, sorted by triage and wait time |
| `POST /referrals/{id}/reply` | referralsFn | B | Dashboard backup for the WhatsApp buttons → SendTaskSuccess |
| `GET /referrals?asha=` | referralsFn | B | Replies and follow-ups for the ASHA |
| `POST /emergency` | emergencyFn | B | Start an emergency: alert CHO and block officer, return the state's numbers |
| `POST /emergency/{id}/called` | emergencyFn | B | Record "Called 108 at 07:42" and update the alert |
| `GET` and `POST /whatsapp/webhook` | waWebhookFn | B | Meta verify handshake; incoming button taps and messages |
| (internal) | waSendFn | B | Invoked by Step Functions, watchlistFn and emergencyFn; never public |

¹ The plan ties `/measure` to measureFn, `/visits` to visitsFn and the webhook to waWebhookFn. The other routes are assigned in `template.yaml`. `GET /people` has no named owner and goes to visitsFn.

### `POST /measure`

```
Request:  {"personId": "P-017", "ageGroup": "2to12m", "fps": 29.7, "durationS": 60,
           "signal": [0.12, 0.15, ...], "background": [0.01, -0.02, ...]}
Success:  {"ok": true, "breathsPerMin": 46, "confidence": 0.82,
           "estimates": {"fft": 46.2, "peaks": 45}, "fastForAge": false}
Refusal:  {"ok": false, "reason": "phone_moving" | "person_moving" | "weak_signal"}
```

- `signal`: one number per frame, tummy-box vertical shift minus background-box shift (hand shake cancelled on the phone). About 1,800 numbers per reading (~30 fps × 60 s). No video ever leaves the phone.
- `background`: the background-box shift per frame, used by the "background still" check.
- `fastForAge`: the count compared with the thresholds in [3.1](#31-fast-breathing-thresholds).
- `ageGroup`: values **TBD** (only `2to12m` appears in the plan).

### `GET /watchlist?village=&date=`

Fri 18 Dec: built by A's watchlistFn to the fields B's watch-list screen reads (PR #11), plus the plan's dimensions, route and status fields (plan v2 §7, §11; PLAN-CHANGES rows 20, 22, 26). B confirms in review.

```
Request:  GET /watchlist?village=DEMO-RAMPUR                   the latest list (today's or the last 2 days')
          GET /watchlist?village=DEMO-RAMPUR&date=2026-12-18   the list made that IST evening
Success:  {"ok": true, "watchlist": {
            "villageDate": "DEMO-RAMPUR#2026-12-18", "village": "DEMO-RAMPUR", "date": "2026-12-18",
            "coldNight": true, "forecastAvailable": true, "forecastMinC": 5, "multiplier": 1.3,
            "forecast": {"source": "Open-Meteo", "fetchedAt": "...", "place": "Rampur (demo village) centre",
                         "simulated": false, "forDate": "2026-12-19", "minC": 5, "maxC": 19.5,
                         "apparentMinC": 2.1, "windMaxKmh": 11.2, "stale": false},
            "generatedAt": "...", "since": "...", "rulesVersion": "watchlist-v1", "ashaId": "S-ASHA-01", "waSentAt": "...",
            "route": {"budgetMin": 180, "usedMin": 81, "visitMin": 15, "walkKmh": 4, "start": "village centre",
                      "tier1Overrun": false},
            "items": [{"order": 1, "personId": "P-001", "householdId": "H-07", "tier": 1, "score": null,
                       "reasons": ["Fast breathing Mon, RED", "Follow-up due"], "walkMin": 7,
                       "dimensions": {"environment": {"minC": 5, "multiplier": 1.3},
                                      "vulnerability": {"points": 5, "factors": [{"name": "Under 2 months", "points": 5}]},
                                      "healthNow": {"tier1": true, "triage": "RED", "reasons": ["..."]},
                                      "uncertainty": {"points": 0, "reasons": []}},
                       "status": "UNVERIFIED", "attempts": 0, "unreachedHighRisk": false}],
            "uncovered": [{"personId": "P-031", "householdId": "H-28", "tier": 2, "score": 2.6, "reasons": [], "dimensions": {}}]}}
No list:  404 {"ok": false, "reason": "no_list"}
```

- **Order:** `items` are in visiting order. Tier 1 comes first and is always listed in full; `route.tier1Overrun` is true when tier 1 alone overruns her time. Tier 2 follows, picked by score per minute of walking until `Staff.availableMin` (180 by default, 15 min a visit) is used. `uncovered` are the homes that didn't fit: information for the block view, not a WhatsApp task.
- **Score:** vulnerability points × `multiplier`, plus uncertainty points; `null` for tier 1. The points are in `backend/functions/watchlist/rules.json`, each with its source or "team's choice".
- **`reasons`:** shown as written: health reasons, then risk factors, then "Check: …" (uncertainty). Age is in `dimensions`, not in `reasons`.
- **`walkMin`:** straight-line from the previous stop (the first from the village centre) at `route.walkKmh`, an assumption the app labels (row 26). Only on `items`.
- **Status, worked out from Visits when read (row 22), never stored:** `status` UNVERIFIED (default, not "safe"), VERIFIED (a SEEN visit since `since`, with its `triage` and `visitId`) or UNREACHABLE; `attempts` counts UNREACHABLE visits since `since`; `unreachedHighRisk` is true for a tier-1 home not seen after 2 attempts or by noon IST the next day.
- **Forecast:** `forecastAvailable: false` (Open-Meteo failed) makes a tier-1-only list with `forecastMinC` and `multiplier` null: no forecast is not a warm night. `coldNight: false` (minimum above 10 °C) means no list: `items` is empty. `source` is "Simulated forecast" and `simulated` true when the demo passes a temperature in. `stale` is true once the forecast is more than 24 h old.
- **Names:** none. The app takes first names from `GET /people`.
- **Made by:** the 6 PM IST schedule (every village), or a direct invoke `{"action": "generate", "village": "DEMO-RAMPUR"}`. Demo mode only: `"simulateMinC": 5`, `"availableMin": 30` (scenario E), `"forecastUnavailable": true` (scenario F) and `"resend": true`. `"send": false` skips WhatsApp. Also demo mode only: when the forecast is above 10 °C, the schedule makes the list for a simulated 5 °C night, labelled as above, and sends no WhatsApp. A re-run the same evening keeps `since`, so visits already made still count.
- **WhatsApp:** on a cold night with homes, watchlistFn invokes waSendFn with `{"action": "watchlist", "staffId": "S-ASHA-01", "villageDate": "...", "template": "kavach_watchlist", "params": ["5", "1. Baby of Sunita (H-07), 2. Ramdeen (H-12)", "https://…/"]}`: first names and household codes only, at most 10 homes. It goes once per list: `waSentAt` is claimed before the send and released if waSendFn doesn't answer `ok: true`, so a re-run sends no second message (E2E step 3) but retries a failed one.

### Every other endpoint

Request and response bodies: **TBD**.

---

## 2. DynamoDB tables

| Table | Key | Main fields |
|---|---|---|
| People | `personId` | householdId, village, firstName, ageGroup, livesAlone, conditions[], homeRisk, lastVisitAt, lastTriage |
| Staff | `staffId` | role (`ASHA` \| `CHO` \| `BLOCK`), name, waPhone, village or block, state (for helpline numbers), optedInAt |
| Visits | `visitId` (GSI: personId) | ashaId, ts, breathsPerMin, confidence, method (`camera` \| `tap`), dangerSigns[], triage (`EMERGENCY` \| `RED` \| `YELLOW` \| `GREEN`) |
| Referrals | `referralId` (GSI: status + createdAt) | kind (`CASE` \| `EMERGENCY`), visitId, personId, status, taskToken, executionArn, choAction, choNote, slaDueAt, waMessageIds[], ambulanceCalledAt, reachedHospital |
| WatchLists | `villageId#date` | village, date, coldNight, forecastAvailable, forecastMinC, multiplier, forecast {}, route {}, items[] {order, personId, householdId, tier, score, reasons[], walkMin, dimensions}, uncovered[], generatedAt, since, rulesVersion, ashaId, waSentAt (see `GET /watchlist`; status is worked out when read) |
| WaEvents | `messageId` (TTL 7 days) | Seen webhook message ids, so retries are ignored |

Keys as built in `template.yaml` (all on-demand billing):

| Table | Partition key | Index / TTL |
|---|---|---|
| People | `personId` (S) | |
| Staff | `staffId` (S) | |
| Visits | `visitId` (S) | GSI `byPerson`: `personId` (S) |
| Referrals | `referralId` (S) | GSI `byStatus`: `status` (S) + `createdAt` (S, ISO-8601) |
| WatchLists | `villageDate` (S), value `"{villageId}#{YYYY-MM-DD}"` | |
| WaEvents | `messageId` (S) | TTL attribute `expiresAt` (epoch seconds, now + 7 days) |

Referral `status`: only `PENDING_CHO` is named in the plan; other values **TBD**.

---

## 3. Triage rules and thresholds

Kavach is a counting aid for the WHO fast-breathing method plus a checklist, not a diagnosis. A doctor mentor confirms the rules.

### 3.1 Fast-breathing thresholds

| Who | Fast-breathing threshold | Source / owner |
|---|---|---|
| Child under 2 months | 60 or more breaths per minute | WHO cut-off |
| Child 2–12 months | 50 or more | WHO cut-off |
| Child 1–5 years | 40 or more | WHO cut-off |
| Elder (60+) | **TBD**, set with a doctor mentor before Day 2 | Do not invent; show who signed it off |

**Slow breathing** also counts, with the cutoffs in `triage_rules.json`:

| Who | RED | YELLOW | Source |
|---|---|---|---|
| Child under 2 months | 30 or fewer | | IMNCI newborn danger signs |
| Child 2 months to 5 years | 9 or fewer | 10 to 19 | NHS England PEWS charts |
| Elder (60+) | 8 or fewer | | RCP NEWS2 |

With a camera count and a hand count, the one that gives the worse triage is used; if they agree, the higher.

### 3.2 Triage levels

| Triage | Rule | What the ASHA hears | What happens next |
|---|---|---|---|
| **EMERGENCY** | Cannot be woken, fitting now, breathing stopped or struggling, blue lips, unconscious from cold, or the EMERGENCY button | Call the ambulance now; first aid | Full-screen emergency mode; CHO and block officer alerted at once |
| **RED** | Any danger sign. Child: cannot drink, convulsions, very drowsy, chest indrawing. Elder: hypothermia signs such as shivering, confusion, slurred speech, drowsiness | Go to the health centre now; route shown | Case card saved; ReferralFlow starts |
| **YELLOW** | Fast breathing for age, no danger sign | CHO will review today | Case card saved; ReferralFlow starts |
| **GREEN** | Normal count, no danger sign | Home-care advice; recheck if worse | Hindi advice played; visit saved |

- **Order:** check top-down, first match wins: EMERGENCY, then RED, then YELLOW, then GREEN.
- **Danger signs override the count.** Any danger sign makes the case at least RED, whatever the breath count.
- **Where:** in visitsFn, and mirrored in the app so triage works offline.

### 3.3 Measurement thresholds (quality gate)

**On the phone** (JavaScript, every frame):
1. Camera stream at about 30 frames/s for 60 s.
2. The ASHA taps the tummy; the app sets a tummy box and a background box.
3. Brightness profile of each box, row by row.
4. Vertical shift against the previous frame (1-D cross-correlation).
5. Tummy shift minus background shift (hand shake cancelled) is sent as `signal`.

**In the cloud** (measureFn, once per reading):
1. Detrend and band-pass, keeping **12–90 breaths per minute**.
2. Two independent estimates: FFT peak and peak counting.
3. Quality gate. Every check must pass:
   - the two estimates are **within 3 breaths/min** of each other
   - first half ≈ second half
   - background still
   - clear dominant peak
4. Pass → `breathsPerMin` + `confidence`. Fail → refusal with a reason (`phone_moving`, `person_moving`, `weak_signal`) and the ASHA retries.

**TBD:** the tolerances for "≈", "still" and "clear"; which failed check gives which reason; how `confidence` is computed.

**Fallback.** If the camera path is not reliable at the Day 2 12:00 go/no-go, switch to tap-assisted counting: the ASHA taps each breath while the live wave guides her eye. The visit is saved with `method: "tap"`; the rest of the app is unchanged.

---

## 4. WhatsApp templates and button payloads

Route B: Meta WhatsApp Cloud API directly, on a free test number. Every send goes through one `send_whatsapp()` function in waSendFn, so moving to AWS End User Messaging Social later changes only that function.

### 4.1 What goes on WhatsApp

| # | To | Message | Type |
|---|---|---|---|
| 1 | ASHA, 6 PM | Cold-night watch list with reasons and a link to open Kavach | Template |
| 2 | CHO | Case card: first name, age group, breath count, triage, plus 3 buttons | Template with quick-reply buttons |
| 3 | ASHA | The CHO's reply as text; Hindi audio clip when her 24-hour window is open | Template, or free-form in the window |
| 4 | ASHA | "Follow-up aaj hai" after 48 hours | Template |
| 5 | CHO + block officer | EMERGENCY: patient, location pin, "108 called at 07:42"; also SLA escalations | Template |
| 6 | Kavach (incoming) | ASHA voice note about a patient, attached to the case card (stretch) | Incoming message |

The camera count and the emergency call never go through WhatsApp.

### 4.2 Templates

Category Utility, language Hindi. Submit on Day 1 morning.

| Template | To | Body | Buttons | Variables |
|---|---|---|---|---|
| `kavach_watchlist` | ASHA | `Aaj raat {{1}}°C tak thand. Pehle in gharon mein jaayein: {{2}}. Kavach kholein: {{3}}` | — | 1 tomorrow's minimum °C · 2 the homes, in order · 3 link to the app |
| `kavach_case_alert` | CHO | `{{1}} ({{2}}), saans {{3}}/min, {{4}}. ASHA: {{5}}` | Aaj laayein / Ghar par dekhbhaal / Escalate | 1 first name · 2 age group · 3 breaths/min · 4 triage · 5 the ASHA (name, confirm) |
| `kavach_cho_reply` | ASHA | `{{1}} ke liye CHO ka jawab: {{2}}` | — | 1 patient's first name · 2 the CHO's reply |
| `kavach_followup` | ASHA | `{{1}} ka follow-up aaj hai.` | — | 1 patient's first name |
| `kavach_emergency` | CHO + block officer | `EMERGENCY: {{1}}, {{2}}. 108 ko {{3}} par call kiya. Location: {{4}}` | — | 1 patient · 2 **TBD** · 3 time 108 was called (e.g. 07:42) · 4 location pin |

### 4.3 Button payloads

Format: **`{referralId}:{ACTION}`**, with `ACTION` one of `BRING`, `HOME`, `ESC`.

| Button | Meaning | Payload (referral R-042) | `decision` sent to Step Functions |
|---|---|---|---|
| Aaj laayein | Bring today | `R-042:BRING` | `BRING` |
| Ghar par dekhbhaal | Home care | `R-042:HOME` | `HOME` |
| Escalate | Escalate | `R-042:ESC` | `ESC` |

A tap reaches the webhook in one of two shapes. Handle both:
- Template quick-reply: message `type: "button"`, payload in `button.payload`.
- Free-form reply button (inside the 24-hour window): `type: "interactive"`, id in `interactive.button_reply.id`.

How a tap moves the referral:
1. Step Functions reaches NotifyCHO and pauses with a task token.
2. waSendFn saves the token on referral R-042 in DynamoDB and sends `kavach_case_alert` with button payloads `R-042:BRING` / `R-042:HOME` / `R-042:ESC`.
3. The CHO's phone shows the alert; the CHO taps "Aaj laayein".
4. Meta POSTs to `/whatsapp/webhook`: message type `"button"`, payload `"R-042:BRING"`.
5. waWebhookFn checks the signature, replies 200 at once, skips duplicate message ids, and checks the sender is R-042's CHO.
6. `SendTaskSuccess(token, {"decision": "BRING"})`, then the token is cleared.
7. Step Functions resumes: RecordAdvice → WhatsApp reply to the ASHA.

The dashboard's `POST /referrals/{id}/reply` does step 6 with the same three decisions.

### 4.4 Webhook rules (`/whatsapp/webhook`)

- `GET`: answer Meta's verify handshake using the verify token.
- `POST`: check `X-Hub-Signature-256` against the app secret, reply 200 at once, skip message ids already in WaEvents, then act.
- Tap buttons in the WhatsApp phone app. Button replies from WhatsApp Web or Desktop are reported to arrive as webhook errors.

### 4.5 Sending rules

- **24-hour window.** When a user messages the business, free-form messages are allowed for 24 hours. Outside it, only approved templates can be sent. That's why the watch list, follow-ups and emergency alerts are templates.
- **Buttons.** A template holds at most three quick-reply buttons.
- **Test number.** It can message up to 5 verified recipient phones, and sending templates from it needs no payment method.
- **Opt-in and privacy.** Each ASHA, CHO and officer opts in when registered (`Staff.optedInAt`). Messages carry first name, household code, triage and count only. Everything else stays behind the dashboard login.
- **Secrets** live in Parameter Store, never in the repo: `/kavach/wa/token` (system-user permanent token), `/kavach/wa/phone_number_id`, `/kavach/wa/app_secret`, `/kavach/wa/verify_token`.

---

## 5. Demo-mode values

One setting switches all of these: the SAM parameter `DemoMode` (default `true`), which functions see as `DEMO_MODE`.

| Value | Real | Demo mode |
|---|---|---|
| CHO reply SLA before the block officer is alerted | RED 2 h, YELLOW 12 h (examples; agree with the mentor) | 1 min |
| Wait before the follow-up reminder | 48 h | 2 min |
| Emergency dial buttons | 108 · 102 (104 in Rajasthan) · 112 | Dummy number (**TBD**), DEMO banner shown |
| "Reached hospital?" check | 2 h after the emergency | **TBD** |

- Demo and testing never dial a real 108 or 112.
- The demo village has 30 households, labelled demo.

---

## 6. To decide at the 9 AM freeze

1. Request and response bodies for every endpoint except `POST /measure`.
2. `ageGroup` values. Only `2to12m` appears in the plan.
3. Referral `status` values beyond `PENDING_CHO`, and whether `choAction` holds `BRING` / `HOME` / `ESC`.
4. Elder (60+) fast-breathing threshold, with a doctor mentor, before Day 2.
5. Quality-gate tolerances, which failed check gives which refusal reason, and how `confidence` is computed.
6. `kavach_emergency` `{{2}}`. Also confirm `kavach_case_alert` `{{5}}` is the ASHA's name.
7. A template for SLA escalations. The plan sends them as message 5, but the `kavach_emergency` body ("108 ko {{3}} par call kiya") does not fit an SLA alert.
8. `GET /referrals?asha=`: Referrals has no `ashaId` (it is on Visits). Either add `ashaId` to Referrals or look it up through `visitId`.
9. The final SLA hours (2 h and 12 h are examples).
10. Demo values: the dummy dial number and the "Reached hospital?" check.
