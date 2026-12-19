# Member B: cloud, app, WhatsApp

This brief is for Member B and for any AI assistant working for B.

**Role:** you own the cloud stack, the two apps (the ASHA phone app and the CHO dashboard) and WhatsApp, end to end. That runs from the API, through Step Functions, to the buttons a CHO taps. Member A owns signals, the watch list and content.

**Source files:**
- The plan: [kavach-plan.pdf](../kavach-plan.pdf)
- The contract: [SPEC.md](../SPEC.md)
- Who owns what: [SPLIT.md](../SPLIT.md)
- Departures from the plan: [PLAN-CHANGES.md](../PLAN-CHANGES.md)

**Plan check:** run the `plan-check` skill at every major step. It compares the work with the plan and the contest rules, and suggests improvements.

## Your files

- **Yours:**
  - `template.yaml`, `samconfig.toml`, `amplify.yml`, `statemachine/`
  - `backend/functions/` `visits`, `referrals`, `emergency`, `wa_send` and `wa_webhook`
  - all of `frontend/` except `frontend/src/asha/capture/`, where you may change only how the screens look (SPLIT.md, "Looks are B's call")
- **Both of you, together only:** `docs/SPEC.md` and `frontend/src/lib/api-types.ts`. Changes to these go in a `spec:` commit, after A agrees.
- **A's, so don't edit them:** `backend/functions/measure/`, `backend/functions/watchlist/`, `frontend/src/asha/capture/`, `validation/`. If you need a change there, ask A or open a small pull request.

## Already built

The skeleton was committed Thu 08:52, so don't rebuild any of this.

- **`template.yaml`:**
  - 7 stub functions on an HTTP API;
  - 6 DynamoDB tables;
  - the ReferralFlow state machine;
  - the Polly audio bucket;
  - the 6 PM Scheduler;
  - one `DemoMode` setting.

  It passes cfn-lint. **It isn't deployed yet.**
- **`statemachine/referral.asl.json`:** the full graph from plan p.9.
  - Waits on a task token for the CHO's reply.
  - Escalates on SLA timeout.
  - Waits 48 h, then sends a follow-up.
  - Timers come from the execution input: `timers.slaS` and `timers.followUpWaitS`. visitsFn sets them from `DEMO_MODE`: 60 s / 120 s in demo; 7200 s (RED) or 43200 s (YELLOW), then 172800 s, in real use.
- **`frontend/`:** a React, Vite, Tailwind and shadcn/ui PWA.
  - ASHA screens: watch list, measure, result and emergency. The CHO dashboard.
  - All are designed layouts showing static demo data.
  - The DEMO banner is in place, and there are no `tel:` links.
  - Your job is to connect them to the API, not to redesign them.
- **measureFn:** A's, on branch `a/measure`. It joins `main` after A's Thursday 18:00 checkpoint.

## First session: do these first

1. **Agree the proposed changes with A:** rows 1–3 of [PLAN-CHANGES.md](../PLAN-CHANGES.md).
   - Four small tasks move from A to you.
   - A sixth WhatsApp template is added, for SLA escalation.
   - The doctor sign-off moves to Friday morning.
2. **AWS:**
   - Get an AWS login from A (an IAM Identity Center user), or agree that A runs the deploys.
   - Install the AWS CLI, the SAM CLI and Docker.
   - Deploy: `sam build && sam deploy`. This creates stack `kavach-dev` in ap-southeast-2 (Sydney: the AWS account only allows that region) with `DemoMode=true`.
   - Only you deploy, and only this one stack. A second stack would also run the 6 PM schedule and send every WhatsApp message twice.
3. **Meta:**
   - Get a system-user permanent token.
   - Store `token`, `phone_number_id`, `app_secret` and `verify_token` in Parameter Store under `/kavach/wa/`.
   - Submit the templates as soon as A sends the Hindi text.
4. **Amplify over HTTPS.** The camera only works over HTTPS. Test on both phones.
5. **Send A the API URL**, the stack output `ApiUrl`. A uses it to test `/measure`.

## Your schedule

Times are IST, from plan §13 (p.16). "A missed checkpoint means switching to its fallback, not pushing on."

| When | You | Notes |
|---|---|---|
| Thu 8–10 | Meta permanent token, submit the templates; SAM project, DynamoDB, Amplify over HTTPS | SAM and DynamoDB are written; deploy them |
| Thu 10–18 | API and demo village (30 households, labelled demo); WhatsApp webhook and sender working | Routes and bodies are in SPEC §1 |
| **Thu 18:00 checkpoint** | API live; the webhook receives a reply from a phone | If templates are late: test with free-form messages inside the 24-hour window, and keep the dashboard reply as backup (§15) |
| Thu 18–23 | ASHA screen 1: watch list, static data | The layout exists |
| Fri 8–12 | ASHA screen 2: measure, danger signs, triage, EMERGENCY button | At 12:00, wire in A's `/measure` and capture component |
| **Fri 12:00 go/no-go** (joint) | A live count on a real person | If it fails: tap-assisted counting |
| Fri 12–18 | Case card; CHO list; WhatsApp case alert with buttons | |
| Fri 18–23 | ReferralFlow with demo mode; button tap → `SendTaskSuccess` | |
| **Fri 23:00 checkpoint** (joint) | Full loop: ASHA → CHO taps on WhatsApp → ASHA hears the reply | |
| Sat 8–14 | Emergency screen (offline, dial buttons, timestamp, 2-hour check); send-when-online queue; follow-up reminders | If PLAN-CHANGES row 1 is agreed, also: watch-list and emergency WhatsApp sends, Polly clips from A's script, check the 6 PM schedule fires |
| Sat 14–18 | Polish; test every template on real phones | |
| **Sat 18:00 feature freeze** | Nothing new after this | |
| Sat 18–23 | Shoot the video (both) | |
| Sun 8–14 | Edit the video, add subtitles, blur phone numbers | |
| Sun 14–18 | README and writeup | Problem, build, where AWS fits, AI tools used, credits |
| Sun 18–20 (both) | Upload to YouTube (unlisted), check the link signed out, make the repo public, submit by 20:00 | The form closes at midnight |

## What you get from A, and what to do until then

| From A | Due | Until then |
|---|---|---|
| Hindi text for the WhatsApp templates | Thu 8 AM (late) | Test with free-form messages inside the 24-hour window |
| A working `POST /measure` | Fri 12:00 | Mock the success and refusal examples in SPEC §1 |
| The capture component: produces the `/measure` request body and draws the live wave | Fri 12:00 | Keep the placeholder on the Measure screen |
| Watch-list items in the WatchLists shape | Fri 23:00 | Show the static demo list |
| Triage and emergency rules, checked by a doctor | Fri morning | Code SPEC §3 exactly as written |
| Other Hindi text: audio script, UI copy check | Sat morning | |

## Rules that matter most for your part

- **WhatsApp sending:**
  - Every message goes through `send_whatsapp()` in `backend/functions/wa_send/`.
  - Messages carry only first name, household code, triage and breath count.
- **Webhook** (SPEC §4):
  - Answer Meta's verification handshake.
  - Check `X-Hub-Signature-256`.
  - Reply 200 straight away.
  - Ignore duplicates, using WaEvents.
  - Accept a tap only if the sender is the referral's CHO.
  - Button taps can arrive in two forms: `button.payload` or `interactive.button_reply.id`. Handle both.
- **Demo mode:** while `DEMO_MODE` is true there are no `tel:` links to 108, 102 or 112. Buttons use a dummy number and the DEMO banner shows.
- **Privacy:** never log request bodies or phone numbers.
- **Secrets:** only in Parameter Store or `frontend/.env.local`.
- **Triage:** any danger sign means at least RED.
- **If you fall behind,** cut in this order (§12):
  1. voice notes;
  2. the nearest-facility route in emergency mode;
  3. the send-when-online queue, replaced by a plain retry button;
  4. Hindi audio on CHO replies, replaced by text.
- **Before merging to `main`,** run `cd frontend && npm run build && npm run lint` and `uvx cfn-lint template.yaml`.
