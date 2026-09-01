# Development

## Prerequisites

- Bun 1.3.14
- A PostgreSQL database dedicated to development
- Chromium when running Playwright

## Setup

```sh
bun install --frozen-lockfile
cp .env.example .env.local
bunx drizzle-kit migrate
bun run dev
```

Replace the example database URLs before running a migration. Never point a
development or test process at a production database.

## Database changes

Schemas live in `src/db/schema`; migrations live in `drizzle`.

```sh
bunx drizzle-kit generate
bunx drizzle-kit migrate
```

Review generated SQL before applying it. Test destructive or backfill changes
against disposable synthetic data first. `DATABASE_URL_UNPOOLED` is preferred
by Drizzle Kit when present.

## Checks

```sh
bunx biome ci .
bunx tsc --noEmit --incremental false
bun run test:unit
bun run build
bun audit --audit-level=high
bun scripts/check-licenses.ts
```

The root `package.json` should expose `license:check` as
`bun scripts/check-licenses.ts` so the documented commands remain aligned.

## Browser tests

Use a migrated database containing only synthetic test data. The E2E process
must set:

```sh
APP_ENV=test
DATA_POLICY_MODE=synthetic
DATABASE_DATA_CLASS=synthetic
AI_PROVIDER_MODE=disabled
E2E_OPERATIONS_ENABLED=true
E2E_OPERATIONS_TOKEN=replace-with-at-least-32-random-characters
```

Playwright bootstraps a disposable synthetic admin in that database before the
suite. Its committed defaults use reserved example data; override
`AURA_BOOTSTRAP_WORKSPACE_SLUG`, `AURA_BOOTSTRAP_WORKSPACE_NAME`,
`AURA_BOOTSTRAP_ADMIN_EMAIL`, and `AURA_BOOTSTRAP_ADMIN_PASSWORD` when the test
environment requires distinct credentials.

Then run:

```sh
bunx playwright install chromium
bunx playwright test
```

Use `AI_PROVIDER_MODE=disabled` for the normal browser suite. Set it to
`synthetic-only` only for a provider-integration test backed by a deterministic
synthetic adapter.

The token authenticates test-only seed and cleanup operations. It is not an
application session secret. Use a unique test secret and do not reuse it outside
the synthetic test environment.

## Live-provider development

Live real-person profiling is an exceptional, approved mode. It requires all
of the following settings plus scoped Google credentials:

```sh
APP_ENV=development
DATA_POLICY_MODE=approved-real-person
DATABASE_DATA_CLASS=personal
AI_PROVIDER_MODE=approved-real-person
REAL_PERSON_PROFILING_ENABLED=true
PRIVACY_REVIEW_ID=external-review-record-id
PRIVACY_NOTICE_VERSION=approved-notice-version
```

Do not use this mode until the deployment has an accountable operator, legal
basis, privacy notice, retention policy, access controls, and provider review.
Automated tests and previews must never use it.
The review ID and notice version refer to external, authorized records. Code
and configuration cannot supply or infer that legal/privacy decision.

## Local verification

GitHub Actions and Dependabot version updates are intentionally disabled for
this repository. Run the main verification gate locally before pushing:

```sh
bun install --frozen-lockfile
bun run verify
```

Run the browser suite against a dedicated synthetic database using the settings
above. Before publishing the repository, scan its complete history for personal
data and leaked credentials:

```sh
bun run pii:history
docker run --rm \
  --volume "$PWD:/repo:ro" \
  --workdir /repo \
  ghcr.io/gitleaks/gitleaks@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f \
  git --no-banner --redact --config .gitleaks.toml --log-opts="--all" .
```

An authorized owner must still complete the license, provenance, privacy, and
security reviews described in the publication checklist.

Preview hosting must set `APP_ENV=preview`, use a dedicated synthetic database,
keep provider mode disabled, and contain no Google or production database
credentials.
