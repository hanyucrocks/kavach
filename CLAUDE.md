# Kavach: rules for AI coding assistants

Read [docs/SPEC.md](docs/SPEC.md) (the contract) and [docs/SPLIT.md](docs/SPLIT.md) (who owns what) before changing anything.

- **The contract is frozen.** Don't change shapes in `docs/SPEC.md` or `frontend/src/lib/api-types.ts` unless both teammates agreed. If something is marked TBD, ask; don't invent it.
- **Stay in your owner's files.** See "Who edits what" in SPLIT.md.
- **Danger signs always override the breath count:** any danger sign means at least RED.
- **Never dial a real emergency number in demo mode.** While `DEMO_MODE` is true, there are no `tel:` links to 108, 102 or 112; buttons use a dummy number and the DEMO banner shows.
- **Privacy.** Never log request bodies or phone numbers. WhatsApp messages carry only first name, household code, triage and breath count. No video leaves the phone.
- **Secrets** live only in Parameter Store (`/kavach/wa/*`) or `frontend/.env.local`.
- **Backend conventions.** Lambdas are Python 3.13 on arm64 with handler `app.handler`. Every WhatsApp send goes through `send_whatsapp()` in `backend/functions/wa_send/`.
- **Before merging to main:** `cd frontend && npm run build && npm run lint`, and `uvx cfn-lint template.yaml`.
