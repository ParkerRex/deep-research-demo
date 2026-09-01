# Aura: AI-assisted research, with a human in the loop

**Turn a synthetic lead into a reviewable research dossier, structured profile
updates, and an auditable operator workflow.**

Aura is an open-source reference application for building high-context AI
workflows without making the model the source of truth. It pairs a polished
real-estate workspace with authenticated access, proposal-first enrichment,
paid-operation controls, and privacy-safe defaults.

> Research fast. Review everything. Persist only what a human approves.

This is a demonstration, not a production CRM, background-investigation
service, or automated decision system. It starts in synthetic-data mode with
AI disabled.

## What makes Aura interesting

| Capability | What it demonstrates |
| --- | --- |
| Research dossiers | Long-form, structured research presented inside an operator workspace |
| Proposal-first enrichment | Model output becomes a reviewable draft, never an automatic identity change |
| Human confirmation | Sensitive identity and qualification updates require a second explicit confirmation |
| Secure workspaces | Database-backed sessions, agent/admin roles, and object-level authorization |
| Cost and abuse controls | Rate limits, budgets, idempotency, execution leases, payload bounds, and provider deadlines |
| Privacy operations | Authorized data export and deletion across the complete buyer graph |
| Safe demo mode | Reserved synthetic identities, isolated test operations, and fail-closed provider access |

## The workflow

```mermaid
flowchart LR
    Gallery["Synthetic listing gallery"] --> Login["Authenticated workspace"]
    Login --> Dashboard["Lead dashboard"]
    Dashboard --> Research["Deep research dossier"]
    Dashboard --> Copilot["Operator copilot"]
    Research --> Review["Human review"]
    Copilot --> Draft["Enrichment proposal"]
    Draft --> Review
    Review -->|"Approve selected fields"| Database[(PostgreSQL)]
    Guardrails["Authorization, budgets, rate limits, leases"] --> Research
    Guardrails --> Copilot
    Provider["Gemini — explicit opt-in"] -.-> Research
    Provider -.-> Copilot
```

The public gallery is read-only. Authenticated operators work inside a scoped
dashboard; all mutations and paid AI calls pass through server-side
authorization and operation controls. See [Architecture](docs/architecture.md)
and [Data flow](docs/data-flow.md) for the full design.

## Stack

- Next.js 16 and React 19
- TypeScript 6
- PostgreSQL with Drizzle ORM
- Google GenAI SDK for optional Gemini workflows
- Tailwind CSS 4
- Bun for installs, scripts, and tests
- Playwright for browser coverage

## Run it locally

You need Bun 1.3.14 and a PostgreSQL database created only for local
development.

```sh
git clone https://github.com/ParkerRex/deep-research-demo.git
cd deep-research-demo
bun install --frozen-lockfile
cp .env.example .env.local
```

Edit `.env.local` and provide:

- local `DATABASE_URL` and `DATABASE_URL_UNPOOLED` values;
- a random `AUTH_LOGIN_HMAC_SECRET` of at least 32 characters;
- `AUTH_TRUSTED_IP_HEADER=x-forwarded-for` for a local proxy that overwrites
  that header.

Then migrate the database and create the first synthetic administrator:

```sh
bunx drizzle-kit migrate

AURA_BOOTSTRAP_WORKSPACE_SLUG=example \
AURA_BOOTSTRAP_WORKSPACE_NAME='Example Realty' \
AURA_BOOTSTRAP_ADMIN_EMAIL=admin@example.com \
AURA_BOOTSTRAP_ADMIN_PASSWORD='replace-with-a-long-random-secret' \
bun run admin:create

bun run dev
```

Open <http://localhost:3000> and sign in with the workspace slug and admin
credentials you just created. Remove the bootstrap password from your shell
and environment after the command completes.

The checked-in environment example uses synthetic data and disables AI. Google
credentials are unnecessary for the normal application, unit tests, build, and
non-provider browser suite.

## Optional Gemini integration

Live provider access is deliberately fail-closed. Enabling it requires an
explicit provider mode plus independent limits for budgets, request rates,
payloads, leases, and timeouts. Real-person mode additionally requires an
external privacy review record and approved notice version.

Start with [Environment variables](docs/environment.md) and [Demo
safety](docs/demo-safety.md). Never add provider credentials to automated tests
or preview deployments.

## Verify the project

The main local gate covers formatting, lint, TypeScript, unit tests, the
production build, dependency vulnerabilities, dependency licenses, and the
current-tree PII policy:

```sh
bun run verify
```

Browser tests require a migrated database containing only synthetic data:

```sh
bunx playwright install chromium
bun run test:e2e
```

Before publishing the repository, run the full-history PII and Gitleaks scans
locally. See [Development](docs/development.md) for the isolated E2E setup and
local verification commands.

## Safety model

Aura is designed to make unsafe modes difficult to enable accidentally:

- synthetic data and disabled AI are the defaults;
- preview and test environments reject personal-data mode;
- model output is stored as a proposal until a human selects it;
- citations are treated as unverified external content;
- test, seed, cleanup, and destructive maintenance paths require explicit
  gates;
- missing auth, rate-limit, budget, or provider configuration fails closed.

These controls are a useful reference, not a substitute for deployment-specific
security, privacy, legal, and provider review.

## Documentation

| Guide | Contents |
| --- | --- |
| [Architecture](docs/architecture.md) | Components, trust boundaries, and runtime responsibilities |
| [Authentication](docs/authentication.md) | Sessions, roles, login throttling, and ownership rollout |
| [Data flow](docs/data-flow.md) | What moves between the browser, server, database, and provider |
| [Development](docs/development.md) | Setup, migrations, browser tests, and local verification |
| [Environment variables](docs/environment.md) | Complete configuration contract |
| [Demo safety](docs/demo-safety.md) | Synthetic defaults and prohibited deployment assumptions |
| [Privacy](PRIVACY.md) | Retention, deletion, export, and operator obligations |
| [Provenance](docs/provenance.md) | Redistribution inventory and publication sign-off |
| [Security policy](SECURITY.md) | Private vulnerability reporting |

## Contributing

Issues and pull requests are welcome. Read [Contributing](CONTRIBUTING.md), use
synthetic fixtures, and do not include credentials, personal data, or public
vulnerability details.

## License

Licensed under [Apache-2.0](LICENSE), subject to the third-party rights and
attributions in [Third-party notices](THIRD_PARTY_NOTICES.md).
