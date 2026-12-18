# Frontend change log

Every change to `frontend/` and every deploy of the hosted site, newest first. Times are IST.

- **Who:** A (signals, watch list, content; owns `src/asha/capture/`) or B (cloud, app, WhatsApp; owns the rest of `frontend/`).
- **Where:** the commit, and the PR it came in with.
- **Status:** `branch` (pushed, no PR), `in review`, `on main`, `live` (on the hosted site).

Add a row in the same commit as the change. Add a deploy row whenever the hosted site is redeployed.

## Changes

| When | Who | What changed | Where | Status |
|---|---|---|---|---|
| Sat 19 Dec 00:05 | B | Landing page: the Fri 23:00 checkpoint was missed, so the P1b items are now **Planned** (v2 §12): readiness check and "support needed" (the whole "Preventive winter support" card), referral completion with a reason, and block counts. The text that described them as working changes with them: the block officer "sees lists; block counts are planned", two differentiators ("Support needs on record" says Planned; "Care checked, not just sent" names only what's built), the command centre's subheading, the "Completed referrals" and "Support needed" figures, and step 7's note. Where the copy said Kavach "records the outcome" or follows a case "until care is confirmed", it now says what's built: a 48-hour recheck and the CHO's decision. Hindi audio stays In progress. Status date: Sat 19 Dec | #18 | in review |
| Fri 18 Dec 20:30 | B | Landing page at `/landing/`, replacing the 17:40 mockup (PLAN-CHANGES row 50, proposed). 11 sections for judges and partners: hero with a block-view preview, the problem, the connected system, 12 features with a camera breath-count simulation (the gate refuses a shaky reading, counting by hand after 2 refusals, and any danger sign makes the result RED), a 7-step walk-through with one fictional household, roles, a block command-centre preview with tabs and an ASHA filter, differentiators, safety, roadmap. Every feature item carries a Built, In progress or Planned chip as of Fri 18 Dec; no statistics or accuracy claims. All data is fictional and labelled, the page makes no API calls, and it has no `tel:` links. Now in the build inputs; the PWA doesn't precache it, and the service worker doesn't answer `/landing/` with the ASHA app. The shared theme moved to `src/theme.css`; the ASHA app and block view CSS is unchanged (same file hash). No new dependencies. Checked at 390 and 1440 px and with reduced motion | #18 | in review |
| Fri 18 Dec 16:44 | A | Measure screen, from the iPhone check: the hand-count card is now yellow (the card's edge is a `ring`, so the old `border` colour never showed) and scrolls to the top when it appears, so its Start button isn't under the EMERGENCY bar | `9b122f4` · #13 | live |
| Fri 18 Dec 15:43 | B | Watch list on watchlistFn as built (A's #12): visits count from the list's `since`, so a re-run the same evening doesn't hide visits already made; "Tonight's list isn't made yet" when the route answers `no_list` (was the sample homes), kept offline too; a warm night says "no list tonight" with the temperature; a home seen from another phone shows its triage, and only this phone's visits link to a Result screen. Tested against A's real watchlistFn | #11 | live |
| Fri 18 Dec 15:30 | B | Watch list polish, using the ui-ux-pro-max design skill (third-party, MIT; list it under AI tools): no text under 14 px (was 11–12 px, one line faded to 80 %), every tap target at least 44 px (actions now 56 px, Hindi over English; Refresh was ~24 px), names and labels never cut off, seen homes keep full contrast with a green edge and check icon instead of fading, urgent homes get a red edge plus "ज़रूरी · Urgent" with an icon, status chips with icons, "Updated…/Offline…" announced to screen readers, progress bar and spinner respect reduced motion. Checked at 360 and 412 px | #11 | live |
| Fri 18 Dec 15:27 | A | Measure screen: the camera count from the capture module (consent, aim with the light check, 60 s with the live wave, a plain instruction on each refusal, counting by hand after 2). When the camera count alone would raise the triage, the screen asks for a 60 s hand count before saving: the higher count wins and both are kept (v2 §6). The typed hand count stays as the fallback. B asked on PR #12, OK pending | `2a19efc` · #13 | live |
| Fri 18 Dec 14:42 | B | This log | #11 | live |
| Fri 18 Dec 14:36 | B | Emergency screen: "Alert not delivered: call the CHO now" with a "Send the alert again" button, never "alerted" when the alert didn't go out. The send queue sends emergency requests before saved visits | `c8d8941` · #8 | live |
| Fri 18 Dec 14:23 | B | Watch list (screen 1) on `GET /watchlist`: tiers, forecast source and freshness, progress bar, status per home (not seen, seen with triage, couldn't reach with attempts). "Couldn't reach" button on every home. `GET /people` register kept on the phone; Measure, Result and the emergency screen use real names, age groups and house codes. New `VITE_ASHA_VILLAGE` | `6474044` · #11 | live |
| Thu 17 Dec 23:43 | B | Dev server: `/api` proxy (`VITE_API_PROXY`) so phones on the Wi-Fi can reach the API after CORS was narrowed | `01dd879` · #9 | live |
| Thu 17 Dec 23:25 | B | Emergency screen: 108 / 102 / 112 buttons (demo number only in demo mode), patient picker, alert status, "Reached hospital?" check, first aid in Hindi and English. Block view: "Open emergencies" list and stat | `73e24ea` · #8 | live |
| Thu 17 Dec 23:11 | B | ASHA app: danger signs never refused, hand-count backstop card, the PR #6 fixes on the phone | `30b661c` · #7 | live |
| Thu 17 Dec 23:04 | B | Block view: live referral lists for the CHO and block officer, backup reply | `e61c7bf` · #7 | live |
| Thu 17 Dec 23:01 | B | ASHA app: Result screen on real visits, send-when-online queue, triage worked out on the phone | `3c6d44b` · #7 | live |
| Thu 17 Dec 22:03 | A | Phone breath capture module (`src/asha/capture/`): camera count, tap counting as the fallback, consent and preflight. Not yet shown on any screen | `26bdf29` · #5 | live (on the Measure screen since #13) |
| Thu 17 Dec 16:14 | B | `.env.example` for the deployed stack | `e0c08b0` · #2 | live |
| Thu 17 Dec 08:52 | A | Skeleton: ASHA app and CHO dashboard shells, theme, Hindi fonts, PWA | `dfb24b5` | live |

## Hosted site deploys

Amplify app `kavach` (`d147n7se5ruzje`), branch `main`, at https://main.d147n7se5ruzje.amplifyapp.com. Deployed by hand: build `frontend/` with `VITE_API_URL` and `VITE_DEMO_MODE=true`, zip `dist/`, upload. `VITE_DEMO_DIAL` is never set there: it would end up in the public bundle.

| When | Job | Built from | What went live | Checked |
|---|---|---|---|---|
| Fri 18 Dec 23:30 | 4 | main `c734297` (#11, #13) | Watch list (screen 1) on `GET /watchlist` with "Couldn't reach" (#11); Measure screen with the camera count, and a hand count when the camera alone would raise the triage (#13). Stack deployed with it: watchlistFn as built (#12), waSendFn `watchlist` action (#14), emergencyFn timeout 20 s | ASHA app and block view load with the DEMO banner; the watch list shows "Tonight's list isn't made yet" (watchlistFn answers `no_list` until a list is generated); the block view's 5 API calls return 200; no `tel:` link on either page; no `tel:` link to 108, 102 or 112 and no phone number in the bundle |
| Fri 18 Dec 14:57 | 3 | main `17d27f6` (#8) | Emergency screen (108 / 102 / 112 on the demo number only, alert status with "Alert not delivered" and resend, "Reached hospital?" check, first aid); block view "Open emergencies". Stack deployed with it: emergencyFn, EmergencyFlow | Emergency screen and block view load with no errors and the DEMO banner; no `tel:` links on the hosted site (no demo number set); block view's 5 API calls return 200; no `tel:` link to 108, 102 or 112 and no phone number in the bundle |
| Fri 18 Dec 14:41 | 2 | main `2458efd` (#7, #9) | Result screen, send-when-online queue, block view on the live API | ASHA and CHO pages load with no errors; the CHO page's 4 API calls return 200 through CORS; no `tel:` link to 108, 102 or 112 in the bundle |
| Thu 17 Dec 23:39 | 1 | main `21336ef` (#5, #6) | First hosted version: demo-data screens | Both pages load with no errors; DEMO banner shown |
