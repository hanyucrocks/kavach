# Kavach: rules for AI coding assistants

## Start of every session

1. **Work out whose assistant you are.** Kavach has two members.
   - **Member A:** signals, watch list, content.
   - **Member B:** cloud, app, WhatsApp.

   Check these in order:
   - The branch prefix: `a/…` means A, `b/…` means B.
   - The GitHub login from `gh api user -q .login`. `BHUMI255` means B. The repo owner (`gh repo view --json owner -q .owner.login`) means A.
   - If you still can't tell, ask the user once.
2. **Read that member's brief:** [docs/roles/A.md](docs/roles/A.md) or [docs/roles/B.md](docs/roles/B.md). It gives their role, the files they own, what to do and by when, and what they are waiting for from the other member. Default to that member's files and tasks.
3. **Run the `plan-check` skill** before starting a task, before each commit or merge, at the 9 AM and 6 PM syncs and checkpoints, and whenever asked "what's next". The plan, [docs/kavach-plan-v2.pdf](docs/kavach-plan-v2.pdf), is the source of truth. It replaced v1, `docs/kavach-plan.pdf`, on Thu 17 Dec (v2 decision D5); v1 is kept only for history. Departures and proposed improvements go in [docs/PLAN-CHANGES.md](docs/PLAN-CHANGES.md).

Read [docs/SPEC.md](docs/SPEC.md) (the contract) and [docs/SPLIT.md](docs/SPLIT.md) (who owns what) before changing anything.

## Rules

- **The contract is frozen.** Don't change shapes in `docs/SPEC.md` or `frontend/src/lib/api-types.ts` unless both teammates agreed. If something is marked TBD, ask; don't invent it.
- **Stay in your owner's files.** See "Who edits what" in SPLIT.md.
- **Danger signs always override the breath count:** any danger sign means at least RED.
- **Never dial a real emergency number in demo mode.** While `DEMO_MODE` is true, there are no `tel:` links to 108, 102 or 112; buttons use a dummy number and the DEMO banner shows.
- **Privacy.** Never log request bodies or phone numbers. WhatsApp messages carry only first name, household code, triage and breath count. No video leaves the phone.
- **Secrets** live only in Parameter Store (`/kavach/wa/*`) or `frontend/.env.local`.
- **Backend conventions.** Lambdas are Python 3.13 on arm64 with handler `app.handler`. Every WhatsApp send goes through `send_whatsapp()` in `backend/functions/wa_send/`.
- **Before merging to main:** `cd frontend && npm run build && npm run lint`, and `uvx cfn-lint template.yaml`.
