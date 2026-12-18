# Frontend change log

Every change to `frontend/` and every deploy of the hosted site, newest first. Times are IST.

- **Who:** A (signals, watch list, content; owns `src/asha/capture/`) or B (cloud, app, WhatsApp; owns the rest of `frontend/`).
- **Where:** the commit, and the PR it came in with.
- **Status:** `branch` (pushed, no PR), `in review`, `on main`, `live` (on the hosted site).

Add a row in the same commit as the change. Add a deploy row whenever the hosted site is redeployed.

## Changes

| When | Who | What changed | Where | Status |
|---|---|---|---|---|
| Fri 18 Dec 16:44 | A | Measure screen, from the iPhone check: the hand-count card is now yellow (the card's edge is a `ring`, so the old `border` colour never showed) and scrolls to the top when it appears, so its Start button isn't under the EMERGENCY bar | this commit · #13 | in review |
| Fri 18 Dec 15:27 | A | Measure screen: the camera count from the capture module (consent, aim with the light check, 60 s with the live wave, a plain instruction on each refusal, counting by hand after 2). When the camera count alone would raise the triage, the screen asks for a 60 s hand count before saving: the higher count wins and both are kept (v2 §6). The typed hand count stays as the fallback. B asked on PR #12, OK pending | `2a19efc` · #13 | in review |
| Fri 18 Dec 14:42 | B | This log | #11 | in review |
| Fri 18 Dec 14:36 | B | Emergency screen: "Alert not delivered: call the CHO now" with a "Send the alert again" button, never "alerted" when the alert didn't go out. The send queue sends emergency requests before saved visits | `c8d8941` · #8 | live |
| Fri 18 Dec 14:23 | B | Watch list (screen 1) on `GET /watchlist`: tiers, forecast source and freshness, progress bar, status per home (not seen, seen with triage, couldn't reach with attempts). "Couldn't reach" button on every home. `GET /people` register kept on the phone; Measure, Result and the emergency screen use real names, age groups and house codes. New `VITE_ASHA_VILLAGE` | `6474044` · #11 | in review |
| Thu 17 Dec 23:43 | B | Dev server: `/api` proxy (`VITE_API_PROXY`) so phones on the Wi-Fi can reach the API after CORS was narrowed | `01dd879` · #9 | live |
| Thu 17 Dec 23:25 | B | Emergency screen: 108 / 102 / 112 buttons (demo number only in demo mode), patient picker, alert status, "Reached hospital?" check, first aid in Hindi and English. Block view: "Open emergencies" list and stat | `73e24ea` · #8 | live |
| Thu 17 Dec 23:11 | B | ASHA app: danger signs never refused, hand-count backstop card, the PR #6 fixes on the phone | `30b661c` · #7 | live |
| Thu 17 Dec 23:04 | B | Block view: live referral lists for the CHO and block officer, backup reply | `e61c7bf` · #7 | live |
| Thu 17 Dec 23:01 | B | ASHA app: Result screen on real visits, send-when-online queue, triage worked out on the phone | `3c6d44b` · #7 | live |
| Thu 17 Dec 22:03 | A | Phone breath capture module (`src/asha/capture/`): camera count, tap counting as the fallback, consent and preflight. Not yet shown on any screen | `26bdf29` · #5 | on main (not on a screen yet) |
| Thu 17 Dec 16:14 | B | `.env.example` for the deployed stack | `e0c08b0` · #2 | live |
| Thu 17 Dec 08:52 | A | Skeleton: ASHA app and CHO dashboard shells, theme, Hindi fonts, PWA | `dfb24b5` | live |

## Hosted site deploys

Amplify app `kavach` (`d147n7se5ruzje`), branch `main`, at https://main.d147n7se5ruzje.amplifyapp.com. Deployed by hand: build `frontend/` with `VITE_API_URL` and `VITE_DEMO_MODE=true`, zip `dist/`, upload. `VITE_DEMO_DIAL` is never set there: it would end up in the public bundle.

| When | Job | Built from | What went live | Checked |
|---|---|---|---|---|
| Fri 18 Dec 14:57 | 3 | main `17d27f6` (#8) | Emergency screen (108 / 102 / 112 on the demo number only, alert status with "Alert not delivered" and resend, "Reached hospital?" check, first aid); block view "Open emergencies". Stack deployed with it: emergencyFn, EmergencyFlow | Emergency screen and block view load with no errors and the DEMO banner; no `tel:` links on the hosted site (no demo number set); block view's 5 API calls return 200; no `tel:` link to 108, 102 or 112 and no phone number in the bundle |
| Fri 18 Dec 14:41 | 2 | main `2458efd` (#7, #9) | Result screen, send-when-online queue, block view on the live API | ASHA and CHO pages load with no errors; the CHO page's 4 API calls return 200 through CORS; no `tel:` link to 108, 102 or 112 in the bundle |
| Thu 17 Dec 23:39 | 1 | main `21336ef` (#5, #6) | First hosted version: demo-data screens | Both pages load with no errors; DEMO banner shown |
