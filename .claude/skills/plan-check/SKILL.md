---
name: plan-check
description: Cross-check Kavach work against the team plan (docs/kavach-plan-v2.pdf) and the Winter Hacks judging rules, then propose plan improvements that raise the chance of winning. Use at every major step - before starting a task or feature, before a commit, merge or pull request, at the 9 AM and 6 PM syncs and each checkpoint in the plan's schedule, when asked for status or "what's next", whenever a decision departs from the plan, and before anything is submitted.
---

# Plan check

`docs/kavach-plan-v2.pdf` (plan v2) is the source of truth for what Kavach builds, when, and who builds it. It became the baseline on Thu 17 Dec (v2 §16, decision D5). `docs/kavach-plan.pdf` is v1, kept only for history: never check against it.

- `docs/SPEC.md` and `docs/SPLIT.md` are derived from it.
- `docs/PLAN-CHANGES.md` records every departure from it, and every improvement proposed on top of it.

Always check against the PDF itself, never against memory of it, SPEC or SPLIT alone. Those can drift; the PDF doesn't.

## 1. Read the sections that apply

```sh
python3 .claude/skills/plan-check/section.py list      # section titles with page numbers
python3 .claude/skills/plan-check/section.py 13        # one section; several: 6 12 13
```

For a diagram, open its image in `docs/plan/img/`: `breath_pipeline.png` (§6), `referral_flow.png` (§8), `button_tap.png` (§10). For anything else on a page, render the page into the scratchpad and look at it:

```sh
pdftoppm -png -r 80 -f <page> -l <page> docs/kavach-plan-v2.pdf <scratchpad>/p
```

| § | Pages | Covers | Read it for |
|---|---|---|---|
| 0 | 1 | Pitch, "why this wins", the numbers, AWS services and plan | Video, writeup, README |
| 1 | 2–3 | The idea, build list vs cut list, features 1–8, privacy promises | Any question of scope |
| 2 | 4 | The 13 improvements from the reviews | Any feature decision |
| 3–4 | 5–6 | Workflow at a glance, then step by step | Screens and flows |
| 5 | 7 | Architecture, AWS services, region and plan | `template.yaml`, infrastructure |
| 6 | 8–9 | Breath counting; consent, indicator, preflight, retry, verify; thresholds; the Fri 12:00 go/no-go | measureFn, capture, triage |
| 7 | 10–11 | Watch list: four dimensions, tiers, statuses, forecast freshness, time budget | watchlistFn |
| 8 | 12–13 | Referral Step Functions, statuses, SLA, pathways and completion | ReferralFlow, referralsFn |
| 9 | 14–15 | Emergency path | Emergency screen and function |
| 10 | 16–18 | WhatsApp messages, templates, webhook, sending rules, alert classes | Templates, wa_send, wa_webhook |
| 11 | 19–20 | Data model and API contract, with v2's field additions | Any SPEC change |
| 12 | 21–22 | Workload split and hours, P0/P1/P1b/P2, cut order, hand-offs | Re-planning, falling behind |
| 13 | 23–24 | Schedule from Thu evening, checkpoints, E2E scenarios A–G | **Every check**: compare with the time now |
| 14 | 25 | Validation protocol, video shot list | Validation study, video |
| 15 | 26 | Risks, fallbacks, night-before checklist | Any risk; before submitting |
| 16 | 27–29 | What v2 changed, how it answers the product prompt, decisions D1–D6, sources | Open decisions, citations |

The contest's own rules and judging criteria are in [rules.md](rules.md). Re-read the live rules page before submitting.

## 2. Compare the plan with the actual state

1. **Time.** Run `TZ=Asia/Kolkata date`. In §13, find the row for now. List what both members should have finished by now. Name the next checkpoint and its fallback. The plan says: "A missed checkpoint means switching to its fallback, not pushing on."
2. **State.**
   - Run `git fetch` first, then `git log --all` to see both members' branches.
   - Check the open items in SPEC §6 and the hand-offs in §12.
   - Look at the code itself.
   - B's progress is only visible through what B has pushed. Say so; don't guess.
3. **Scope.**
   - Flag anything being built that's on the cut list (§1).
   - Flag P1b work started before the Fri 23:00 checkpoint passes, and P2 work while behind (§12).
   - Flag anything that would land after the feature freeze (Sat 19, 18:00).
   - When the team is behind, apply the cut order in §12, in that order.
4. **Hard rules.** These never bend for score or speed:
   - Any danger sign means at least RED, and EMERGENCY overrides everything.
   - "Counting aid, not a diagnosis."
   - No child is filmed. The elder is a consenting adult volunteer.
   - No video leaves the phone. WhatsApp messages carry first name and household code only. Request bodies and phone numbers are never logged.
   - In demo mode there is no real 108, 102 or 112 dialling, and the DEMO banner is shown.
   - One stack, run on the account's credits with a budget alert: it's on the Paid plan, not Free (§0, §15; PLAN-CHANGES rows 14 and 16). Secrets stay in Parameter Store.
   - Contest rules ([rules.md](rules.md)):
     - the repo is public at submission, with history inside the event dates;
     - the video is under 3 minutes and shows AWS;
     - AI tools are listed;
     - everything not written by the team is credited and licensed.
5. **Known departures.** Read `docs/PLAN-CHANGES.md`. Don't re-flag rows marked agreed or done. Flag anything new.

## 3. Improve the plan, every time

Propose 1 to 3 changes that raise the score against the five judging criteria in [rules.md](rules.md). For each, state:

- which criterion it moves;
- what changes, the hours it costs and who does it;
- what it displaces (slack, or an item from the cut order);
- the risk if it goes wrong.

Ranking, in this order:

1. Make work that already exists visible to judges: video shots, README numbers, the writeup.
2. Cut the risk to the demo loop.
3. Add a feature only before Friday noon, and only if the loop already works. The rules say: "One feature that runs beats five that almost do."

Never:

- add features after the Sat 19, 18:00 freeze (after it, only fixes, video and writeup);
- change SPEC or B's work without B agreeing;
- trade a hard rule for score.

Record every proposal in `docs/PLAN-CHANGES.md` with status `proposed`. The user decides.

- Once both members agree, set it to `agreed`.
- If it changes SPEC or SPLIT, update those too. A SPEC change goes in its own `spec:` commit.

## 4. Report

Keep it short, and cite the plan for each claim, for example (§13, p.23).

- **On plan**
- **Behind:** each item, with the time the plan set for it
- **Ahead**
- **New departures**
- **Next checkpoint:** the time, what passes it, and the fallback
- **Improvements:** ranked, each with its criterion, hours and owner
