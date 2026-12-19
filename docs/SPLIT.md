# Who builds what

Two people, about 39 hours each. Based on the 44/44 split in the plan (section 12), adjusted for what the skeleton already covers. The contract is [SPEC.md](SPEC.md); this file says who owns which part of it.

- **Member A:** signals, watch list, content.
- **Member B:** cloud, app, WhatsApp.

## Remaining work

### A: about 39 h

| Work | Hours | Note |
|---|---|---|
| Phone motion capture: camera, tap-to-select boxes, row profiles, shift, shake cancel | 8 | `frontend/src/asha/capture/` |
| measureFn: detrend, band-pass, FFT, peak counting | 7 | |
| Quality gate, retry reasons, live wave | 3 | Replaces the static wave placeholder |
| Validation study: 30+ recordings, accuracy table | 4 | |
| watchlistFn: forecast, scoring, route, reasons | 5 | |
| Hindi audio script | 1 | B generates the clips |
| Emergency content: helplines per state, first aid, trigger rules | 1 | |
| WhatsApp Hindi template text, plus an SLA-escalation template | 0.5 | B submits and sends |
| Doctor/ASHA outreach | 2 | Get the elder threshold and emergency signs signed off |
| Video: script, storyboard, shooting | 4 | |
| README: accuracy results | 1 | |
| Integration and bug bash | 2 | |
| Freeze meeting | 0.5 | |

### B: about 38.5 h

| Work | Hours | Note |
|---|---|---|
| Deploy the stack, connect Amplify over HTTPS | 1 | `template.yaml` is written |
| API: people, visits, referrals + demo-village seed data (30 households) | 6 | |
| ASHA app: connect the 3 screens to the API, audio playback, offline triage | 6 | Layouts and design are done |
| CHO dashboard: live list + backup reply button | 1 | Layout done |
| ReferralFlow: store token, SendTaskSuccess, timers from DEMO_MODE | 3.5 | State machine done |
| Send-when-online queue | 2 | |
| Emergency screen: dial buttons, timestamp, 2-hour check | 1.5 | Layout and offline cache done |
| WhatsApp: Meta setup, webhook, `send_whatsapp()`, buttons → Step Functions | 4 | |
| Watch-list and emergency WhatsApp sends, audio on replies | 1.5 | From A |
| Generate the Hindi audio clips and store them in S3 | 1 | From A |
| README architecture section, check the 6 PM schedule fires | 1.5 | From A |
| Video: shooting, editing, subtitles | 5 | |
| README and writeup | 2 | |
| Integration and bug bash | 2 | |
| Freeze meeting | 0.5 | |

## Hand-offs

| What | From → to | When | Until then |
|---|---|---|---|
| Hindi template text (6 templates) | A → B | Thu 17, first thing | Templates can't be submitted |
| `POST /measure` working | A → B | Fri 18, 12:00 | B mocks the success and refusal examples in SPEC section 1 |
| Capture component: outputs the `/measure` request body, draws the live wave | A → B | Fri 18, 12:00 | Agree its inputs and outputs at the 9 AM freeze; B keeps the placeholder |
| Watch list items in the WatchLists shape | A → B | Fri 18, 23:00 | B shows the static demo list |
| Triage and emergency trigger rules, doctor-checked | A → B | Fri 18, morning | B codes SPEC section 3 as written |
| All other Hindi text: audio script, UI copy check | A → B | Sat 19, morning | |

Syncs: 15 minutes at 9 AM and 6 PM daily. Every checkpoint in the plan's schedule is a joint go/no-go.

## Who edits what

| Owner | Paths |
|---|---|
| A | `backend/functions/measure/`, `backend/functions/watchlist/`, `frontend/src/asha/capture/`, `validation/` |
| B | Everything else: `template.yaml`, `samconfig.toml`, `statemachine/`, the other five functions, `frontend/` screens and components |
| Both, together only | `docs/SPEC.md`, `frontend/src/lib/api-types.ts` |
| Each, own file only | Your own brief, `docs/roles/A.md` or `docs/roles/B.md` |
| Either, by adding rows | `docs/PLAN-CHANGES.md`. A new row starts as `proposed`; its status changes only when both agree |

If A needs a change in `template.yaml` (numpy for measureFn, more memory), ask B or open a small pull request.

### Looks are B's call

B can change how anything in `frontend/` looks without asking A: colours, type, spacing, corners, icons, animation. This includes the styling and layout in A's `frontend/src/asha/capture/*.tsx`. (PLAN-CHANGES row 60)

Still A's: the words in `capture/copy.ts`, what the capture steps do, and the `.ts` files there.

Any design keeps these:

- **Triage:** the four levels look clearly different from each other, and each always has its icon and word.
- **Readable outdoors:** text at least 4.5:1 against its background, checkbox and input outlines at least 3:1, tap targets at least 44 px.
- **Always visible:** the DEMO banner, the EMERGENCY button, and "Camera on · video not saved" while the camera is on.

Colours live in one place: the `:root` block of `frontend/src/index.css` (`frontend/src/theme.css` once #18 merges). Change the values and keep the names, and every screen follows, the capture screens included. A few copies don't follow: `theme-color` in `index.html` and `cho/index.html`, the manifest colours in `vite.config.ts`, `public/icon.svg`, and the dark yellow text in `lib/triage.ts` and `WatchList.tsx`.

## Git

- `main` must always build. Before merging, run:
  - `cd frontend && npm run build && npm run lint`
  - `uvx cfn-lint template.yaml`
- Work on short branches named after the owner: `a/measure`, `b/webhook`. Pull `main` before starting, and merge back at least before each 9 AM and 6 PM sync.
- A change to SPEC or `api-types.ts` goes in its own commit, starting `spec:`, and only after both agree.
- Never commit secrets. They live in Parameter Store (`/kavach/wa/*`) or `frontend/.env.local`.

## AWS

- One stack, `kavach-dev` in ap-southeast-2 (Sydney), deployed by B from `main`. The WhatsApp webhook points at it. ApiUrl: `https://tipjvbajgi.execute-api.ap-southeast-2.amazonaws.com`.
- The AWS account is B's. It belongs to an AWS Organization whose policy allows only ap-southeast-2 (PLAN-CHANGES row 14). That also puts it on the Paid plan, with usage paid from its $100 in credits, so B keeps a budget alert on it (row 16).
- No personal stacks: a second stack would also run the 6 PM schedule and send duplicate WhatsApp messages.
- A develops measureFn and watchlistFn locally against recorded clips and sample data. No AWS is needed for that; the code reaches AWS through `main`.
- `DemoMode` stays `true` for all testing and filming.
- A needs no AWS access. To debug measureFn or watchlistFn in the cloud, ask B for the CloudWatch log lines.
