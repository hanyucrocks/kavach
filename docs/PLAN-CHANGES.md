# Changes to the plan

The baseline is [kavach-plan.pdf](kavach-plan.pdf). This file records every change to it, so the plan check doesn't flag the same thing twice:

- **departures:** where the build differs from the plan;
- **gaps:** something the plan requires that isn't done yet;
- **improvements:** proposals to raise the score.

Statuses run `proposed` → `agreed` (by both) → `done`, or `dropped`. A change that touches B's work or SPEC needs B to agree.

| # | Date | Type | Change | Plan ref | Why | Owner | Status |
|---|---|---|---|---|---|---|---|
| 1 | Thu 17 | departure | Rebalance the split: the nightly scheduler check, generating the Polly clips (A still writes the script), the watch-list and emergency WhatsApp sends, and the README architecture section move from A to B | §12 p.15 | The skeleton already did about 9.5 h of B's work | A+B | proposed: B to confirm |
| 2 | Thu 17 | departure | A sixth WhatsApp template, for SLA escalation | §10 p.12, §8 p.9 | None of the 5 fits: `kavach_emergency` says 108 was called | A writes, B submits | proposed (SPEC §6 item 7) |
| 3 | Thu 17 | departure | Doctor sign-off of the triage and emergency rules moves from Sat morning to Fri morning | §12 hand-offs, §13 Sat | B codes against those rules on Friday | A | proposed |
| 4 | Thu 17 | departure | `GET /people` is served by visitsFn. The frontend is React, Vite, Tailwind and shadcn/ui | §11 p.14 | The plan leaves both open | — | done |
| 5 | Thu 17 | gap | 9 AM freeze: API bodies, ageGroup enum, statuses and the other SPEC §6 items. Also the final name (the Kavach / Indian Railways clash) | §2 #7 and #10, §12, §15 | Missed at 9 AM | A+B | open: settle the items that block work, at the latest by the 18:00 sync |
| 6 | Thu 17 | gap | Hindi WhatsApp template text | §12 hand-offs, §13 Thu 8–10 | Was due at 8 AM; B can't submit templates without it, and approval takes hours | A | drafted Thu 13:45 in [TEMPLATES.md](TEMPLATES.md): B to review and submit |
| 7 | Thu 17 | gap | Validation truth needs two independent counts of each video, as well as the metronome rate | §14 p.17 | Add the columns to `validation/clips.csv` before Friday's recordings | A | open |
| 8 | Thu 17 | gap | The repo must be public at submission (it's private now). The writeup, not only the README, lists AI tools and credits; credits cover the fonts, shadcn/ui and Open-Meteo | rules.md, §15 | Contest rules | A+B | open: Sun checklist |
| 9 | Thu 17 | improvement | Hallway test: during Saturday's bug bash, hand the phone to someone outside the team with no instructions, and fix wherever they get stuck | rules.md "Design and usability", §13 Sat 14–18 | The criterion literally asks whether an outsider would know what to do | A+B, 0.5 h | proposed |
| 10 | Thu 17 | improvement | Screen-record every checkpoint the moment it passes: live count, WhatsApp tap, Step Functions graph | §14 video, §15 | Judges see only the video. Saved footage protects it if something breaks on Saturday night | A+B, ~0 h | proposed |
| 11 | Thu 17 | departure | Template text: Devanagari script; no body starts or ends on a variable; `kavach_emergency` gets the number dialled as `{{4}}`, moving the location to `{{5}}`; Hindi button labels with the same payloads; footer "counting aid, not a diagnosis"; the app isn't named in the bodies. Also settles SPEC §6 item 6 (`kavach_emergency` `{{2}}` = the emergency signs; `kavach_case_alert` `{{5}}` = the ASHA's first name and village) | §10 p.13, SPEC §4 and §6 | Meta rejects variables at the start or end of a body; "108" is wrong in demo mode and for 102 calls; a name change would mean resubmitting | A drafts, B agrees | proposed: then a `spec:` commit updates SPEC §4 |
