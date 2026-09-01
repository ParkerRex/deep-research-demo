# Environment variables

Copy `.env.example` to `.env.local` for local work. Values in `.env.local` are
not committed. Hosting, database, and provider credentials must be scoped to a
single environment.

## Policy controls

- `APP_ENV`: `development`, `test`, `preview`, or `production`. Set it
  explicitly in tests and hosting rather than relying only on `NODE_ENV`.
- `DATA_POLICY_MODE`: `synthetic` or `approved-real-person`. Test and preview
  environments require `synthetic`.
- `DATABASE_DATA_CLASS`: `synthetic` or `personal`. Test and preview
  environments require `synthetic`.
- `AI_PROVIDER_MODE`: `disabled`, `synthetic-only`, or
  `approved-real-person`. Tests and previews use `disabled`. `synthetic-only` is an
  explicit opt-in for deterministic provider-integration tests.
- `REAL_PERSON_PROFILING_ENABLED`: explicit boolean gate. Defaults to `false`.
  Approved real-person mode requires it to be `true`.
- `PRIVACY_REVIEW_ID`: identifier for an external, authorized privacy review.
  Required for approved real-person mode; empty by default.
- `PRIVACY_NOTICE_VERSION`: version of the deployment-specific notice approved
  by that external review. Required for approved real-person mode; empty by
  default.
- `PERSONAL_DATA_RETENTION_DAYS`: positive integer. Defaults to `30`; the
  deployer must implement and verify the corresponding deletion process.

## Operational controls

- `DEMO_SEED_ENABLED`: permits synthetic demo seeding outside production when
  the data-policy and database classes are synthetic. Defaults to `false`.
- `E2E_OPERATIONS_ENABLED`: permits test-only operations only in a synthetic
  `test` environment. Defaults to `false`.
- `E2E_OPERATIONS_TOKEN`: secret of at least 32 characters required when E2E
  operations are enabled. Send it only in the test operation header.
- `DESTRUCTIVE_MAINTENANCE_ENABLED`: explicit gate for destructive maintenance.
  Defaults to `false`; never enable it in a public web process.

## Authentication

- `AUTH_SESSION_TTL_SECONDS`: authenticated session lifetime in seconds. Defaults
  to seven days and must remain between 15 minutes and 30 days.
- `AUTH_LOGIN_HMAC_SECRET`: independent secret of at least 32 characters used to
  pseudonymize login-throttle keys. Do not reuse an application or provider
  credential.
- `AUTH_TRUSTED_IP_HEADER`: lowercase header name written by the trusted edge
  proxy, such as `cf-connecting-ip`. The proxy must overwrite this header rather
  than forwarding a client-supplied value.
- `AUTH_LOGIN_RATE_LIMIT`: maximum login attempts for one throttle key during a
  window.
- `AUTH_LOGIN_RATE_WINDOW_SECONDS`: login-throttle window length.

Create or rotate an administrator with `bun run admin:create`. The command-only
variables `AURA_BOOTSTRAP_WORKSPACE_SLUG`, `AURA_BOOTSTRAP_WORKSPACE_NAME`,
`AURA_BOOTSTRAP_ADMIN_EMAIL`, and `AURA_BOOTSTRAP_ADMIN_PASSWORD` are required
for that invocation and should not be persisted in a shared environment file.

## Paid AI admission controls

Paid AI operations fail closed until every value below is configured:

- `AI_OPERATION_HASH_SALT`: independent secret of at least 32 characters for
  pseudonymous operation identifiers.
- `AI_MONTHLY_BUDGET_UNITS`: workspace monthly budget in provider billing units.
- `AI_RATE_LIMIT_PER_USER`, `AI_RATE_LIMIT_PER_WORKSPACE`, and
  `AI_RATE_LIMIT_PER_IP`: maximum admitted operations for each scope per window.
- `AI_RATE_LIMIT_WINDOW_SECONDS`: shared admission-control window length.
- `AI_OPERATION_LEASE_SECONDS`: maximum time an admitted operation may retain
  its execution lease.
- `AI_OPERATION_TIMEOUT_MS`: provider-call deadline.
- `AI_TRUSTED_IP_HEADER`: optional lowercase edge-proxy header used for the IP
  limit. If set, the proxy must overwrite it; otherwise the IP limit fails
  closed for requests without a trusted address.

## Database

- `DATABASE_URL`: primary runtime PostgreSQL connection string.
- `DATABASE_URL_UNPOOLED`: direct connection preferred by migration tooling.
- `POSTGRES_URL`, `POSTGRES_PRISMA_URL`, and `POSTGRES_URL_NON_POOLING`: runtime
  compatibility fallbacks. Prefer the `DATABASE_URL` names in new deployments.

Use different credentials and databases for development, E2E, preview, and
production. A synthetic database must contain no copied production records.

## Google provider

- `GOOGLE_SERVICE_ACCOUNT_JSON`: service-account JSON supplied as a secret.
- `GOOGLE_SERVICE_ACCOUNT_JSON_BASE64`: base64 alternative to the JSON value.
  Set only one representation.
- `GOOGLE_GEMINI_USER_PROJECT`: optional quota/billing project.
- `GOOGLE_CLOUD_USER_PROJECT`: compatibility fallback for the billing project.

Google credentials are allowed only for explicitly approved live-provider
testing or deployment. They must be absent from automated tests and previews.
Never expose these values to the browser, commit them, or print them in logs.

The privacy review values record a human decision made outside the codebase.
They must not be populated merely to bypass the runtime gate.

## Required mode combinations

Local synthetic development:

```sh
APP_ENV=development
DATA_POLICY_MODE=synthetic
DATABASE_DATA_CLASS=synthetic
AI_PROVIDER_MODE=disabled
```

E2E:

```sh
APP_ENV=test
DATA_POLICY_MODE=synthetic
DATABASE_DATA_CLASS=synthetic
AI_PROVIDER_MODE=disabled
E2E_OPERATIONS_ENABLED=true
```

Preview:

```sh
APP_ENV=preview
DATA_POLICY_MODE=synthetic
DATABASE_DATA_CLASS=synthetic
AI_PROVIDER_MODE=disabled
E2E_OPERATIONS_ENABLED=false
DEMO_SEED_ENABLED=false
```
