---
name: plan-check
description: Cross-check Kavach work against the team plan (docs/kavach-plan.pdf) and the Winter Hacks judging rules, then propose plan improvements that raise the chance of winning. Use at every major step - before starting a task or feature, before a commit, merge or pull request, at the 9 AM and 6 PM syncs and each checkpoint in the plan's schedule, when asked for status or "what's next", whenever a decision departs from the plan, and before anything is submitted.
---

# Plan check

`docs/kavach-plan.pdf` is the source of truth for what Kavach builds, when, and who builds it.

- `docs/SPEC.md` and `docs/SPLIT.md` are derived from it.
- `docs/PLAN-CHANGES.md` records every departure from it, and every improvement proposed on top of it.

Always check against the PDF itself, never against memory of it, SPEC or SPLIT alone. Those can drift; the PDF doesn't.

## 1. Read the sections that apply

```sh
python3 .claude/skills/plan-check/section.py list      # section titles with page numbers
python3 .claude/skills/plan-check/section.py 13        # one section; several: 6 12 13
```

For a diagram, render the page into the scratchpad and look at it:

```sh
pdftoppm -png -r 80 -f <page> -l <page> docs/kavach-plan.pdf <scratchpad>/p
```

| § | Page | Covers | Read it for |
|---|---|---|---|
| 0 | 1 | Pitch, "why this wins", the numbers | Video, writeup, README |
| 1 | 2 | The idea, build list vs cut list, privacy promises | Any question of scope |
| 2 | 3 | The 13 improvements made after judging the idea | Any feature decision |
| 3–4 | 4–5 | Workflow | Screens and flows |
| 5 | 6 | Architecture, AWS services | `template.yaml`, infrastructure |
| 6 | 7 | Breath counting, quality gate, thresholds (diagram) | measureFn, capture, triage |
| 7 | 8 | Watch-list scoring and route | watchlistFn |
| 8 | 9 | Referral Step Functions (diagram) | ReferralFlow |
| 9 | 10–11 | Emergency path | Emergency screen and function |
| 10 | 12–13 | WhatsApp templates, webhook, sending rules | Templates, wa_send, wa_webhook |
| 11 | 14 | Data model and API contract | Any SPEC change |
| 12 | 15 | Workload split, cut order, hand-offs | Re-planning, falling behind |
| 13 | 16 | Four-day schedule and checkpoints | **Every check**: compare with the time now |
| 14 | 17 | Validation protocol, video shot list | Validation study, video |
| 15 | 18 | Risks, fallbacks, night-before checklist | Any risk; before submitting |

The contest's own rules and judging criteria are in [rules.md](rules.md). Re-read the live rules page before submitting.

## 2. Compare the plan with the actual state

1. **Time.** Run `TZ=Asia/Kolkata date`. In §13, find the row for now. List what both members should have finished by now. Name the next checkpoint and its fallback. The plan says: "A missed checkpoint means switching to its fallback, not pushing on."
2. **State.**
   - Run `git fetch` first, then `git log --all` to see both members' branches.
   - Check the open items in SPEC §6 and the hand-offs in SPLIT.
   - Look at the code itself.
   - B's progress is only visible through what B has pushed. Say so; don't guess.
3. **Scope.**
   - Flag anything being built that's on the cut list (§1).
   - Flag anything that would land after the feature freeze (Sat 19, 18:00).
   - When the team is behind, apply the cut order in §12, in that order.
4. **Hard rules.** These never bend for score or speed:
   - Any danger sign means at least RED, and EMERGENCY overrides everything.
   - "Counting aid, not a diagnosis."
   - No child is filmed. The elder is a consenting adult volunteer.
   - No video leaves the phone. WhatsApp messages carry first name and household code only. Request bodies and phone numbers are never logged.
   - In demo mode there is no real 108, 102 or 112 dialling, and the DEMO banner is shown.
   - AWS Free plan only. Secrets stay in Parameter Store.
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

Keep it short, and cite the plan for each claim, for example (§13, p.16).

- **On plan**
- **Behind:** each item, with the time the plan set for it
- **Ahead**
- **New departures**
- **Next checkpoint:** the time, what passes it, and the fallback
- **Improvements:** ranked, each with its criterion, hours and owner
