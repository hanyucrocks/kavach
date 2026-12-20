<div align="center">

# Kavach

**A winter shield for children and elders, run from the ASHA worker's phone.**

Built in four days for Winter Hacks 2026 (WeMakeDevs × AWS)

[![AWS Lambda: 7 functions](https://img.shields.io/badge/AWS_Lambda-7_functions-FF9900?style=flat-square&logo=awslambda&logoColor=white)](#built-on-aws)
[![AWS Step Functions: 2 workflows](https://img.shields.io/badge/Step_Functions-2_workflows-E7157B?style=flat-square&logo=amazonwebservices&logoColor=white)](#built-on-aws)
[![Amazon EventBridge Scheduler: 6 PM every evening](https://img.shields.io/badge/EventBridge_Scheduler-6_PM_every_evening-E7157B?style=flat-square&logo=amazonwebservices&logoColor=white)](#built-on-aws)
[![Amazon DynamoDB: 6 tables](https://img.shields.io/badge/DynamoDB-6_tables-4053D6?style=flat-square&logo=amazondynamodb&logoColor=white)](#built-on-aws)
[![Amazon API Gateway: 12 routes](https://img.shields.io/badge/API_Gateway-12_routes-8C4FFF?style=flat-square&logo=amazonapigateway&logoColor=white)](#built-on-aws)
[![AWS Amplify Hosting: live](https://img.shields.io/badge/Amplify_Hosting-live-DD344C?style=flat-square&logo=awsamplify&logoColor=white)](#built-on-aws)
[![AWS SAM: one template](https://img.shields.io/badge/AWS_SAM-one_template-232F3E?style=flat-square&logo=amazonwebservices&logoColor=white)](#built-on-aws)
[![React 19 PWA](https://img.shields.io/badge/React_19-PWA%2C_works_offline-087EA4?style=flat-square&logo=react&logoColor=white)](#run-it)
[![Python 3.13 on arm64](https://img.shields.io/badge/Python_3.13-arm64-3776AB?style=flat-square&logo=python&logoColor=white)](#run-it)

**[Watch the demo (2:52)](https://youtu.be/uyXqnCikTss)** · **[Take the tour](https://main.d147n7se5ruzje.amplifyapp.com/landing/)** · **[Open the ASHA app](https://main.d147n7se5ruzje.amplifyapp.com)** · **[Open the CHO dashboard](https://main.d147n7se5ruzje.amplifyapp.com/cho/)**

<a href="https://main.d147n7se5ruzje.amplifyapp.com/landing/"><img src="docs/img/app/10-tour.jpg" width="900" alt="The tour page. The words Knock first, in ice, stand over a snowy village at night, with live numbers from the app below."></a>

[Screenshots](#screenshots) · [Judge it in 90 seconds](#judge-it-in-90-seconds) · [Why it matters](#why-it-matters) · [Camera count](#the-camera-breath-count) · [Built on AWS](#built-on-aws) · [What's real](#whats-real-simulated-and-planned) · [Hard questions](#hard-questions) · [Run it](#run-it)

</div>

> Tonight drops to 5 °C. At 6 PM the ASHA gets a WhatsApp list of the homes to check first, and why. Next morning her phone camera counts each patient's breaths in 60 seconds, a danger-sign checklist sets the triage, and the case reaches the CHO on WhatsApp. One tap sends the advice back to her in Hindi, and 48 hours later Kavach reminds her to check on the patient again. A home nobody answered is never marked safe.

The hosted app is in demo mode: the village, homes and people are made up, and there is no login yet.

Kavach is a **counting aid, not a diagnosis**. In demo mode it never dials 108, 102 or 112: on the hosted app the emergency buttons only record the tap, and a DEMO banner stays on screen.

## Screenshots

The ASHA app on Sun 20 Dec 2026. The homes and people are made up; the person in the camera shot is an adult team member.

| <img src="docs/img/app/1-watch-list.jpg" width="200" alt="The cold-night watch list. Savitri, 75 or older, is third and marked urgent, with her reasons: danger sign, follow-up due, unsafe heating, temporary shelter and no warm bedding."> | <img src="docs/img/app/2-camera.jpg" width="200" alt="The camera count. A box marks the tummy, a wave shows its movement, and the label says the camera is on and the video is not saved."> | <img src="docs/img/app/3-danger-sign.jpg" width="200" alt="The visit screen with a hand count of 20 and the danger sign Confusion ticked."> | <img src="docs/img/app/4-red-result.jpg" width="200" alt="The result is RED for Kaushalya, with a count of 20: go to the health centre now."> |
|:---:|:---:|:---:|:---:|
| **1. Tonight's list**<br>Who to check first, and why | **2. The camera counts**<br>60 seconds, video not saved | **3. Danger signs**<br>A normal count, but confused | **4. The result**<br>Any danger sign means RED |

| <img src="docs/img/app/5-home-check.jpg" width="200" alt="The home check. A fire in a closed room is chosen, and a warning says its gas can kill."> | <img src="docs/img/app/6-follow-up.jpg" width="200" alt="The follow-up visit asks if the advised care happened. The answer is no, because of fog."> | <img src="docs/img/app/7-emergency.jpg" width="200" alt="The emergency screen, with 108, 102 and 112 first, then first aid for the cold. It says DEMO: no call is placed."> | <img src="docs/img/app/8-offline.jpg" width="200" alt="A GREEN result made with no signal. The header says one visit is waiting to send."> |
|:---:|:---:|:---:|:---:|
| **5. Is the home ready?**<br>A closed-room fire gets a warning | **6. Follow-up**<br>Did the care happen? If not, why? | **7. Emergency**<br>Numbers first, then first aid | **8. No signal**<br>Still triages, sends later |

**The CHO dashboard:** open emergencies, cases with no reply in time, and who is still waiting.

<img src="docs/img/app/9-dashboard.jpg" width="820" alt="The CHO dashboard, with counts of open emergencies, cases waiting for the CHO, cases with no reply in time and open RED cases, then the lists.">

## Judge it in 90 seconds

1. **Open the [ASHA app](https://main.d147n7se5ruzje.amplifyapp.com)** on a phone or a laptop. You'll see the cold-night list: who to check first, and why.
2. **Tap "Start visit"** on an elder (aged 60 or over). Type a hand count of 20, tick "उलझन · Confusion", and tap "See the result". The count is normal, but the result is RED: a danger sign always outranks the count.
3. **Open the [CHO dashboard](https://main.d147n7se5ruzje.amplifyapp.com/cho/).** Your case is there. Tap "आज लाएँ · Bring today" within a minute, as the CHO would on WhatsApp. If you wait longer, the case moves to "No reply in time".
4. **Go back to the result screen.** The CHO's advice has arrived, in Hindi and English.

To try the camera count, tap the camera button on a visit. Film an adult lying down, from the side, for 60 seconds.

The people are made up and no ambulance is ever called. The WhatsApp messages are real, but they go only to the team's phones.

## Why it matters

- **A seasonal killer.** Pneumonia causes 16.31% of deaths in Indian children under five ([NCDC, SAANS 2025][saans]). Every November to February, the government's SAANS campaign sends ASHAs on home visits, and India has more than 10.40 lakh ASHAs ([factsheet][ashas]). The national cold-wave advisory lists elderly people and children among the vulnerable ([NCDC][coldwave]).
- **Counting breaths by eye is unreliable.** In a systematic review, health workers' counts were within ±3 breaths/min of the reference only 47% of the time (median) ([review][hw]). Automated counters haven't fixed it: in a trial of four devices, none agreed well with the reference ([trial][devices]).
- **The first mile is where cases get lost.** The cold-night list, the visit and the referral are three separate steps, and silence between them is easily read as "all fine". Kavach links them and treats silence as a status of its own.

## What it does

1. **6 PM: the cold-night watch list.** On a night forecast at 10 °C or colder, `watchlistFn` ranks the ASHA's homes. Urgent cases come first (recent fast breathing, a danger sign, an open referral). Then come the most vulnerable homes she can walk to in the time she has. Each home shows its reasons, and she gets the list on WhatsApp.
2. **The visit.** The phone camera counts breaths for 60 seconds while she ticks a danger-sign checklist. The triage is worked out on the phone, so it works offline, and again in the cloud. **Any danger sign means at least RED**, whatever the count. When the camera count alone would send a case onward, she first counts by hand for 60 seconds. The count that gives the more serious result is used, and the CHO sees both.
3. **The referral.** A RED or YELLOW case starts a Step Functions workflow. The CHO gets the case on WhatsApp with reply buttons, and one tap sends the advice back to the ASHA in Hindi. If nobody answers in time, the case goes to the block officer. After 48 hours the ASHA gets a follow-up reminder. Her recheck visit closes the referral: the care happened, or it didn't and why (no transport, fog, cost, refused). If the patient is still ill, the same visit opens a new case.
4. **Emergency.** One button opens the ambulance numbers and first aid, even offline. The first call tap alerts the CHO and the block officer once. The app then asks "Reached hospital?", and the case closes as `COMPLETED`, or as `NOT_COMPLETED` with a reason. If nobody has answered after two hours, the CHO and the block officer are reminded.
5. **Nothing goes quiet.** Every listed home ends `VERIFIED`, or stays visible as `UNVERIFIED` or `UNREACHABLE`. A home that hasn't been reached is never marked safe. The CHO dashboard lists the people she couldn't reach and the people who didn't fit her walk.

## The camera breath count

**On the phone.** The ASHA taps the edge of the tummy. For each frame, the app averages each row of a tummy box, and of a still background box, into a brightness profile. It then finds how far each profile moved, using normalised cross-correlation. The tummy's movement minus the background's movement cancels out hand shake. Only that series of numbers is sent: **no video leaves the phone.**

**In the cloud** (`measureFn`). The signal is band-passed to 12–90 breaths/min and counted two independent ways, by the FFT peak and by counting peaks. A quality gate then has to pass: the two estimates agree within 3/min, the two halves of the minute agree, the background was still, and there is one clear peak. It also refuses breathing slower than 12 a minute, which would otherwise be counted at double the rate. If any check fails, the app gets no number, only a plain instruction such as "Rest your elbow and hold it still". After two refusals, the ASHA counts by hand.

**Validation set 1** (Fri 18 Dec; [protocol](validation/README.md), [session log](validation/session-log.md)):

| Within the metronome's rate | Kavach, set 1 | Health workers by eye ([review][hw], median) |
|---|---|---|
| ±2 breaths/min | 100% (8 of 8) | 39% |
| ±3 breaths/min | 100% | 47% |
| ±5 breaths/min | 100% | 67% |

![Set 1: eight camera counts plotted against the metronome, all within 1 breath a minute. 7 of 15 steady attempts were refused, and so was the one shaken reading.](validation/accuracy.png)

- **Error:** 0.5 breaths/min on average, 1 at worst, across 8 counted readings from 12 to 45 breaths/min.
- **The gate:** it refused 4 of 12 saved readings (33%). Counting attempts that weren't saved, it refused 7 of 15 (47%). It refused 1 of 1 deliberately shaken reading.
- **Plan check:** the Fri 12:00 go/no-go (within ±3/min) passed.
- **Limits:**
  - One adult team member, lying down and breathing to a metronome, with the phone hand-held by a volunteer.
  - No child is filmed, and this is not a clinical validation.
  - The health-worker figures come from real patients in other studies, so they are context, not a head-to-head comparison.
  - Set 1 ran on counter version `camera-v1`. The app now runs `camera-v2`, which tracks movement better against plain backgrounds. The counting itself hasn't changed, but `camera-v2` hasn't had its own validation set yet.
  - The check for slow breathing came later. It has been tested on synthetic signals only, and it changes none of set 1's results.

**Fast-breathing thresholds.** Children: the WHO cut-offs, as used in SAANS and F-IMNCI (60, 50 and 40/min for under 2 months, 2–12 months and 1–5 years). Elders: 30/min, from NICE CG191's CRB-65.

**Slow breathing counts too.** RED: 30 or fewer under 2 months (IMNCI newborn danger signs), 9 or fewer from 2 months to 5 years (NHS England PEWS charts), and 8 or fewer from 60 (RCP NEWS2). YELLOW: 10 to 19 from 2 months to 5 years. Splitting the children's range into RED and YELLOW was our own choice.

With no doctor mentor available, each rule cites a published guideline instead ([SPEC §3](docs/SPEC.md#3-triage-rules-and-thresholds)).

## Built on AWS

**The whole system.** Meena is the demo's ASHA. The health officer is the CHO, and the block view is the CHO dashboard.

![The whole system in three parts. On the phone, one React app shows tonight's list, measures movement, works offline and has an emergency screen. On AWS, seven Python functions start at 6 PM, count breaths two ways, rank homes, run triage, and wait, remind and escalate. It reaches the ASHA, the health officer and the block officer on WhatsApp, and the health centre through the block view.](docs/img/architecture-system.png)

**What each AWS service does.** The backend is one SAM template. Amplify Hosting serves the app.

![The AWS services and how they connect. The phone loads the app from Amplify and calls API Gateway, which has 12 routes. Seven Lambda functions do the work. EventBridge Scheduler starts watchlistFn at 6 PM, which reads the Open-Meteo forecast. Two Step Functions workflows do the waiting. DynamoDB holds six tables, Parameter Store holds the WhatsApp secrets, and a CloudWatch alarm fires if a night's list fails. WhatsApp messages go out through waSendFn, and taps come back through API Gateway.](docs/img/architecture-aws.png)

**The path of each call:**

```mermaid
flowchart LR
  subgraph phone["ASHA's phone: PWA on Amplify Hosting"]
    app["App: register, watch list,<br/>visit, offline triage"]
    cam["Camera: motion numbers only"]
  end
  dash["CHO dashboard"]
  api["API Gateway<br/>HTTP API"]
  app --> api
  cam --> api
  dash --> api
  sched["EventBridge Scheduler<br/>6 PM IST"] --> watchlist
  meteo["Open-Meteo forecast"] --> watchlist
  api --> measure["measureFn<br/>counts breaths"]
  api --> visits["visitsFn<br/>triage"]
  api --> watchlist["watchlistFn<br/>ranks homes"]
  api --> referrals["referralsFn"]
  api --> emergency["emergencyFn"]
  visits -->|RED or YELLOW| rflow["Step Functions<br/>ReferralFlow"]
  emergency --> eflow["Step Functions<br/>EmergencyFlow"]
  rflow --> send["waSendFn"]
  eflow --> send
  watchlist --> send
  send --> wa["WhatsApp Cloud API"]
  wa -->|CHO taps a button| hook["waWebhookFn"]
  hook -->|SendTaskSuccess| rflow
  referrals -->|reply from the dashboard| rflow
```

| Service | What it does in Kavach |
|---|---|
| AWS Amplify Hosting | Serves the ASHA app and the CHO dashboard, an installable PWA |
| Amazon API Gateway (HTTP API) | One API for the app, the dashboard and the WhatsApp webhook |
| AWS Lambda (7 functions, Python 3.13 on arm64) | Counting breaths, triage, referrals, the watch list, emergencies, sending WhatsApp, receiving taps |
| AWS Step Functions | `ReferralFlow` waits for the CHO's tap with a task token, escalates on timeout and follows up. `EmergencyFlow` runs the 2-hour hospital check |
| Amazon EventBridge Scheduler | Runs the watch list at 6 PM IST every evening |
| Amazon DynamoDB (6 tables) | People, staff, visits, referrals (emergencies included), watch lists, and the WhatsApp messages already handled |
| AWS Systems Manager Parameter Store | The WhatsApp token and secrets, never in the repo |
| AWS SAM | The whole stack as code in [`template.yaml`](template.yaml), deployed to ap-southeast-2 (Sydney) |

WhatsApp goes through Meta's WhatsApp Cloud API on its free test number.

## Privacy and safety

- **No video leaves the phone.** Only the motion numbers do.
- **WhatsApp messages are minimal.** They carry only a first name, a household code, the triage and the breath count.
- **No personal data in logs.** Request bodies and phone numbers are never logged.
- **Secrets stay out of the repo.** They live only in Parameter Store.
- **No login yet.** Anyone with the link can open the demo and read its data, so it holds only made-up people. The register returns names, house codes and age groups, and keeps health conditions and home locations on the server. The watch list still shows its reasons, such as "COPD", because the ASHA needs them. Login, with separate ASHA, CHO and block officer roles, has to come before any real household data.
- **Demo mode never dials an emergency number.** There are no links to 108, 102 or 112, and the DEMO banner shows on every screen.
- **No child is filmed.** The video's patients are adult team members, captioned as a recreated scene.

## What's real, simulated and planned

| Part | State | Detail |
|---|---|---|
| Camera breath count | Implemented | Runs on the phone and `measureFn`. Tested on one adult, not on patients |
| Weather forecast | Implemented | Live from Open-Meteo. For the demo we can set a cold night by hand. On a warm night, demo mode makes the 6 PM list for a simulated 5 °C night and sends no WhatsApp. Either way the app says "Simulated forecast" |
| WhatsApp messages and reply buttons | Implemented | Through Meta's WhatsApp Cloud API on its free test number, which reaches only the team's registered phones |
| Referral and emergency workflows | Implemented | Step Functions. Demo mode shortens the waits: 1 minute for the CHO's reply (real use: 2 or 12 hours), 2 minutes for the follow-up (48 hours) and for the hospital check (2 hours) |
| Village, homes, patients and staff | Simulated | 30 made-up households in a demo village |
| Calls to 108, 102 and 112 | Simulated | Demo mode never places one. Kavach has no link to the ambulance service's systems |
| Closing a referral from the follow-up visit | Implemented | The visit screen asks whether the advised care happened, and the CHO dashboard lists closed cases |
| Home readiness check and support needed | Implemented | The ASHA records it at the visit, and the CHO dashboard lists the homes by house code. Kavach doesn't deliver anything or tell a partner |
| Block-level totals | Planned | No counts yet of homes seen and not reached, or of each ASHA's load |
| Hindi audio | Planned | The [script](docs/AUDIO.md) is written. The app shows the advice as Hindi text |
| Login and roles | Planned | See [Privacy and safety](#privacy-and-safety) |
| eSanjeevani teleconsultation | Planned | "Send to doctor" is recorded, and the CHO arranges the doctor outside Kavach |
| IMD cold-wave warnings | Planned | Only the forecast minimum decides a cold night today |

## Hard questions

- **Has it been tested on patients?** No. Set 1 is one adult team member breathing to a metronome, and no ASHA has used the app yet. A study on real children, against a clinician's count, has to come before any real use.
- **It refused 7 of 15 attempts. Isn't that a lot?** Yes. We chose no number over a wrong one, and after two refusals she counts by hand. Getting that rate down is the next job for the camera.
- **Is there an AI model in it?** No. The count is signal processing, and the triage is a short list of published rules. Both give the same answer every time, and anyone can check them.
- **Who approved the triage rules?** No clinician has. Each rule cites a published guideline, and Kavach is a counting aid, not a diagnosis.
- **What if there's no signal?** The triage runs on the phone, and the visit is saved and sent when the signal returns. The camera count and the WhatsApp messages need a connection, so offline she counts by hand.
- **What if nobody answers a case?** The block officer is alerted. If the officer doesn't answer either, the case stays on the dashboard under "No reply in time" and isn't escalated further.
- **Why WhatsApp?** The CHO can answer with one tap, with no new app to install. The test number reaches only registered phones; real use needs a verified business number and approved templates.

## Status (Sun 20 Dec, 23:00)

- ✅ The 6 PM run works by itself. On Sat 19 and Sun 20 Dec it read the real forecast (9.3 °C, then 9.7 °C), made the list and sent it to the ASHA's phone on WhatsApp at 18:00.
- ✅ The camera count works on a real iPhone (validation set 1).
- ✅ The ASHA app and the CHO dashboard are live on the hosted site.
- ✅ The full loop has run on the deployed stack, with real WhatsApp messages (Sun 20 Dec, demo timers):
  - the CHO answered a RED case on WhatsApp 28 seconds after it was saved, and the advice went to the ASHA a second later;
  - the follow-up reminder went out 2 minutes after that;
  - a case nobody answered went to the block officer after 1 minute;
  - an emergency alerted the CHO and the block officer in 2 seconds, and closed as "Reached hospital".
- ✅ 303 automated tests pass: 205 for the backend, 98 for the breath count.
- ✅ Live since 13:37 on Sun 20 Dec: closing a referral from the follow-up visit, the dashboard's list of missed people, the slow-breathing check, and the shorter register. The home readiness check followed at 14:06. The full loop above ran before these updates; a RED case, the CHO's tap on WhatsApp and the reminder ran again after them, on Sunday evening.
- ✅ Tried on the live app on Sunday evening: a home readiness check was saved (21:22), and a follow-up visit closed a referral as "care didn't happen: fog" (21:57).
- ⏳ Still to confirm on a real phone: sending saved visits after being offline.
- ⏳ Still to do: a validation set on `camera-v2`.

## Run it

You'll need Node 20+, Python 3.13+, Docker, [uv](https://docs.astral.sh/uv/), the AWS CLI and the SAM CLI (`brew install awscli aws-sam-cli`).

**Frontend:**

```sh
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

Open `https://localhost:5173` for the ASHA app and `https://localhost:5173/cho/` for the dashboard. To use the camera on a phone, join the same Wi-Fi, open `https://<laptop-ip>:5173` and accept the certificate warning: phone cameras need HTTPS.

**Backend:**

```sh
uvx cfn-lint template.yaml
sam build
sam deploy    # stack kavach-dev in ap-southeast-2, DemoMode=true; deployed by Member B only
```

The WhatsApp secrets go in Parameter Store: `/kavach/wa/token`, `/kavach/wa/phone_number_id`, `/kavach/wa/app_secret` and `/kavach/wa/verify_token`.

**Tests:**

```sh
cd backend && uv run --with pytest --with boto3 pytest -q tests   # API, triage, flows, WhatsApp
cd validation && uv run pytest -q                                 # counter, extractor, phone parity (Node 23.6+)
cd frontend && npm run build && npm run lint                      # before merging to main
```

## Repository

| Path | What |
|---|---|
| `template.yaml`, `samconfig.toml` | The AWS SAM stack |
| `backend/functions/<name>/app.py` | The Lambda handlers. `backend/tests/` holds the tests and `backend/seed/` the demo data |
| `statemachine/` | `referral.asl.json` and `emergency.asl.json` (Step Functions) |
| `frontend/` | The ASHA app, the CHO dashboard (`cho/`) and the tour page (`landing/`): React, Vite, Tailwind, shadcn/ui, PWA. The camera count is in `src/asha/capture/` |
| `validation/` | The breath-count study: protocol, metronome, extractor, counter runs, session log |
| `docs/` | The plan, the contract and the run sheets (below) |
| `amplify.yml` | The Amplify Hosting build |

**Docs:**
- [Plan v2](docs/kavach-plan-v2.pdf): the source of truth, with its sources in §16.
- [SPEC](docs/SPEC.md): the API, tables, triage rules and demo mode.
- [SPLIT](docs/SPLIT.md): who builds what.
- [PLAN-CHANGES](docs/PLAN-CHANGES.md): every departure from the plan, and why.
- [E2E](docs/E2E.md): the end-to-end run sheet.
- [TEMPLATES](docs/TEMPLATES.md): the WhatsApp message templates.
- [AUDIO](docs/AUDIO.md): the Hindi audio script, with its first-aid sources.

## Team

| Member | Built |
|---|---|
| **Agnish Bauri** ([hanyucrocks](https://github.com/hanyucrocks)) | Signals: the camera breath count and its validation, the watch list, content |
| **Bhumi Kumari Singh** ([BHUMI255](https://github.com/BHUMI255)) | Cloud, the app and WhatsApp |

## AI tools used

- **Claude Code (Anthropic)**, used by both members to write and review code, tests and docs. It was also used to draft the contract from the plan and to generate the repo skeleton.
- **ui-ux-pro-max** design skill (third-party, MIT), used to polish the watch list and the camera screens.

## Credits

- **Weather:** forecast data by [Open-Meteo.com](https://open-meteo.com/), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Messaging:** WhatsApp Cloud API by Meta.
- **Medical rules:**
  - WHO fast-breathing cut-offs, as used in F-IMNCI 2023;
  - NICE CG191 (CRB-65);
  - for slow breathing: IMNCI newborn danger signs, NHS England PEWS charts and RCP NEWS2;
  - SAANS 2025 ([NCDC][saans]);
  - the Delhi DGHS and [NCDC][coldwave] cold-wave advisories.
- **Open-source libraries:**
  - React, Vite, Tailwind CSS, shadcn/ui, Radix UI, three.js, tw-animate-css and vite-plugin-pwa (MIT);
  - lucide (ISC);
  - wouter (Unlicense);
  - class-variance-authority (Apache-2.0);
  - Anek Latin and Mukta (SIL OFL 1.1);
  - NumPy and SciPy (BSD-3-Clause);
  - boto3 (Apache-2.0).
- **Icons in the architecture diagrams:** AWS Architecture Icons by Amazon Web Services, and the React, Python and people icons, all taken from the [diagrams](https://github.com/mingrammer/diagrams) package (MIT). The React and Python logos belong to their owners.
- **Ice letters on the tour page:** outlines of Climate Crisis, by The Climate Crisis Project Authors (SIL OFL 1.1).
- **Fonts in the plan PDFs:** DejaVu (Bitstream Vera licence).
- **Tools behind the validation study:** OpenCV (Apache-2.0) and Matplotlib (Matplotlib License, PSF-based).

[saans]: https://ncdc.mohfw.gov.in/uploads/pdf/SAANS%202025%20Guidance%20Note.pdf
[ashas]: https://www.newkerala.com/news/a/over-1040-lakh-ashas-1058-lakh-anganwadi-workers-427.htm
[coldwave]: https://web.archive.org/web/20240803103856/https://ncdc.mohfw.gov.in/wp-content/uploads/2024/04/88873217491672207210.pdf
[hw]: https://core.ac.uk/download/519715371.pdf
[devices]: https://pmc.ncbi.nlm.nih.gov/articles/PMC6677646
