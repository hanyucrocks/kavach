# The end-to-end run: Fri 23:00 checkpoint and Saturday's bug bash

The run of PLAN-UPDATE §12 (row 27), mapped to the prompt's scenarios A–G by plan v2 §13 (p.23–24). Run it on a call, with each phone screen-recording (row 10).

**What passes at 23:00 (v2 §13):** the full loop (the ASHA's case reaches the CHO, the CHO taps a button **in WhatsApp**, and the ASHA gets the reply) plus steps 1–8 below.

- **Pass:** P1b goes ahead on Saturday, including the live summary page (row 44).
- **Miss:** P1b becomes "planned" in the writeup. Don't push on: switch to the fallbacks and retry the WhatsApp steps at Sat 8:00.

## Who holds what

A and B are in different places, so each person records their own phone.

| Role | What's open | Who |
|---|---|---|
| ASHA | The hosted app (`https://main.d147n7se5ruzje.amplifyapp.com`) and WhatsApp | A (iPhone) |
| CHO | WhatsApp and the block view (`/cho/`) | B |
| Block officer | WhatsApp | A third phone: B's second number or a family member's. Confirm before 22:30 |

All three numbers must be verified recipients of the Meta test number (it allows 5).

## Before 22:30

| | Item | Who |
|---|---|---|
| ☐ | `main` deployed with #11 (watch-list screen) and #12 (watchlistFn) merged | B |
| ☐ | waSendFn has the `watchlist` action (#12, "Needs you" item 2) | B |
| ☐ | Parameter Store `/kavach/wa/*` holds the token, phone number ID, app secret and verify token; the webhook is registered and subscribed to `messages` | B |
| ☐ | Templates approved? If not, use the v2 §15 fallback: **each of the 3 phones sends "Hi" to the test number between 22:00 and 22:30**, so the 24-hour windows are open. waSendFn already falls back to free-form text with reply buttons | B; all phones |
| ☐ | The seed has someone in tier 1 for step 2: P-001 with `lastTriage: "RED"` (#12, "Needs you" item 4) | B |
| ☐ | Seed run with the 3 numbers (step 1). The numbers go in the environment only: never in the repo, a log or a chat | B |
| ☐ | `DemoMode` is `true`, and the DEMO banner shows in the app | B; A checks |
| ☐ | Screen recording works on every phone | Everyone |

Handy values:

```sh
API=https://tipjvbajgi.execute-api.ap-southeast-2.amazonaws.com
WL=$(aws cloudformation describe-stack-resource --stack-name kavach-dev --logical-resource-id WatchlistFn \
       --query StackResourceDetail.PhysicalResourceId --output text)      # B only: A has no AWS access
wl() { aws lambda invoke --function-name "$WL" --cli-binary-format raw-in-base64-out --payload "$1" /dev/stdout; }
```

Anyone can read the list with `curl`; it carries no names:

```sh
curl -s "$API/watchlist?village=DEMO-RAMPUR" | jq '.watchlist | {forecast, multiplier, waSentAt,
  items: [.items[] | {order, tier, score, status, attempts, reasons}]}'
```

## Steps 1–8: the checkpoint

| # | Who | Do | Expect | Check |
|---|---|---|---|---|
| 1 | B | `SEED_WA_ASHA=… SEED_WA_CHO=… SEED_WA_BLOCK=… AWS_PROFILE=kavach uv run --with boto3 backend/seed/seed_demo.py --stack kavach-dev` | "30 households, … people, 3 staff", and all 3 staff with a WhatsApp number | The script's output. On the ASHA phone, names appear on the Measure screen's patient line |
| 2 | B | `wl '{"action":"generate","village":"DEMO-RAMPUR","simulateMinC":5}'` | `"ok": true`, `"tier1": 1` or more, `"send": "sent"`. In the app: "Simulated forecast", tier 1 first, reasons on every home, all "Not seen yet" | The app; the `curl` above shows the four sub-scores in `dimensions` (the screen doesn't show them yet) |
| 3 | B | Run step 2's command again | `"send": "already_sent"`; no second message on the ASHA's phone | `waSentAt` in `curl` is unchanged |
| 4 | A | Open WhatsApp on the ASHA phone | **One** watch-list message: 5°C, homes in the same order as the app, first names and household codes only | The phone |
| 5 | A | Home 1 (tier 1): Measure, count by hand for 60 s, tick a danger sign, See result | RED, "go to the health centre now"; the visit is saved | B reads the newest Visits item: `method: tap`, `quality: NOT_USED`, `verification: MANUAL`, the sign, `triage: RED` |
| 5b | A | Camera part of step 5: consent, a **shaken** reading, the retry, a count | Refusal with an instruction ("The phone moved…"), then a count | **Tonight on the dev page** (`https://<laptop IP>:5173/src/asha/capture/dev.html` with `npm run dev`, as in validation) until the camera is in the Measure screen; then in the app, where the visit stores `method: camera`, `quality: PASS`, `refusals`, `verification` |
| 6 | A, then B | Home 2: "Couldn't reach", nobody home. Then B runs step 2's command again | In the app: "Couldn't reach", attempt 1. After the re-run: `status: UNREACHABLE`, `attempts: 1`, a "Check: couldn't reach Fri" reason, and no second message | App; `curl` |
| 7 | B | On the CHO's phone, tap **आज लाएँ (Aaj laayein)** on step 5's case alert | Step Functions moves past the wait; the ASHA gets the CHO's reply in Hindi; the block view shows the case as Advised | Step Functions graph for the referral; the ASHA phone. **This is the full loop** |
| 8 | A, then nobody | Home 3: a second case. A child aged 1–5, hand count 45 (fast: 40 or more), no sign: YELLOW. Nobody answers it | After 1 minute (demo SLA), the block officer's phone gets the escalation; the block view lists it under "No reply in time" | The block officer's phone; the graph |

**If WhatsApp isn't working by 23:00:** run steps 1–3, 5 and 6, then step 7 with the block view's reply button. That proves Step Functions and the reply path, but by the plan it's a **miss**: P1b becomes "planned", and steps 4, 7 and 8 are retried on WhatsApp at Sat 8:00.

## Also run, if time allows (otherwise in Saturday's bug bash)

| # | Scenario | Do | Expect |
|---|---|---|---|
| 9 | — | Wait 2 minutes after step 7 | The follow-up reminder reaches the ASHA once |
| D | Referral | The follow-up visit for home 1 | The referral closes as COMPLETED or NOT_COMPLETED |
| E | ASHA overload | `wl '{"action":"generate","village":"DEMO-RAMPUR","simulateMinC":5,"availableMin":30,"send":false}'` | Tier 1 kept in full; the rest in `uncovered` ("not covered"); `route.tier1Overrun` if tier 1 alone overruns |
| F | Weather unavailable | `wl '{"action":"generate","village":"DEMO-RAMPUR","forecastUnavailable":true}'` | A tier-1-only list labelled "forecast unavailable"; `"send": "no_forecast"`; no stale list shown as live |
| 10 | Emergency | Tick an emergency sign | Full-screen mode, the DEMO dialer (the team phone or nothing, never 108/102/112), and the CHO and officer alerted once |
| G / 11 | Offline | Airplane mode, then a hand count and save; then back online | Saved in the queue; sent once when back online |

Then put the demo state back: `wl '{"action":"generate","village":"DEMO-RAMPUR","simulateMinC":5,"send":false}'`.

## Results

Fill in during the run. Recordings stay on the phones until the video edit; blur phone numbers before anything is shared (v2 §13).

| # | Time (IST) | Pass / fail | Notes | Recording |
|---|---|---|---|---|
| 1 | Fri 23:42 | Pass | Re-seeded with all 3 WhatsApp numbers: S-ASHA-01, S-CHO-01 and S-BLOCK-01 each have one (checked in the Staff table, numbers not printed). 37 people; P-001 `lastTriage: "RED"`. The earlier seed had no numbers, so a first step 2 at 23:34 made the list but answered `failed:no_phone` and sent nothing | |
| 2 | Fri 23:42 | Pass | `ok: true`, cold night, simulated 5 °C, ×1.3; 10 homes, `tier1: 1`, 27 not covered; `send: sent` (Meta accepted it at 23:42:50). App: "Simulated forecast", tier 1 first (Baby of Sunita, H-07: danger sign Fri, RED; referral open), reasons on every home, all "Not seen yet". `curl` shows the four sub-scores in `dimensions` | |
| 3 | Fri 23:43 | Pass | `send: already_sent`; `waSentAt` unchanged (23:42:50 IST); no second message | |
| 4 | Fri 23:43 | Pass | One watch-list message on the ASHA phone (A's iPhone), confirmed by A. Still to confirm from A's recording: 5 °C, homes in the app's order, first names and household codes only | |
| 5 | | | | |
| 5b | | | | |
| 6 | | | | |
| 7 | | | | |
| 8 | | | | |

**Checkpoint:** ☐ pass, P1b on Saturday · ☐ miss, P1b "planned" and the WhatsApp steps retried at Sat 8:00
