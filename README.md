# Kavach

A winter shield for children and elders, run from the ASHA worker's phone. Winter Hacks 2026.

## Docs

- [docs/SPEC.md](docs/SPEC.md): the frozen contract (API, tables, triage rules, WhatsApp templates, demo mode). Source of truth.
- [docs/SPLIT.md](docs/SPLIT.md): who builds what, hand-offs, git and AWS rules.
- [docs/kavach-plan.pdf](docs/kavach-plan.pdf): the full plan.

## Layout

| Path | What |
|---|---|
| `template.yaml`, `samconfig.toml` | AWS SAM stack: HTTP API, 7 Lambdas, 6 DynamoDB tables, schedule, audio bucket |
| `statemachine/referral.asl.json` | ReferralFlow (Step Functions) |
| `backend/functions/<name>/app.py` | Lambda handlers (Python 3.13, arm64) |
| `frontend/` | ASHA app (`index.html`) and CHO dashboard (`cho/index.html`): React, Vite, Tailwind, shadcn/ui, PWA |
| `amplify.yml` | Amplify Hosting build (app root `frontend`) |

## Setup

Prerequisites: Node 20+, Python 3.13+, Docker, [uv](https://docs.astral.sh/uv/), AWS CLI and SAM CLI (`brew install awscli aws-sam-cli`).

**Frontend**

```sh
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

Open `https://localhost:5173` for the ASHA app and `https://localhost:5173/cho/` for the dashboard. To use the camera on a phone, join the same Wi-Fi, open `https://<laptop-ip>:5173` and accept the certificate warning. Phone cameras only work over HTTPS.

**Backend**

```sh
uvx cfn-lint template.yaml
sam build
sam deploy    # stack kavach-dev, ap-southeast-2 (Sydney), DemoMode=true; deployed by Member B only (see SPLIT)
```

The WhatsApp secrets go in Parameter Store, never in the repo: `/kavach/wa/token`, `/kavach/wa/phone_number_id`, `/kavach/wa/app_secret`, `/kavach/wa/verify_token`.

## Before merging to main

```sh
cd frontend && npm run build && npm run lint
uvx cfn-lint template.yaml
```

## AI tools used

- Claude Code (Anthropic): extracted the spec from the plan, generated the repo skeleton.
