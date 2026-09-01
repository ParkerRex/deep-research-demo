# Architecture

Deep Research Demo is a Next.js App Router application. Server components load
dashboard data; client components manage interactive lead capture, dossier,
enrichment, and copilot views. Server actions and route handlers mediate writes
and provider calls.

## Main components

- `src/app`: public funnel, agent dashboard, metadata, and route handlers
- `src/components`: browser UI for listings, leads, dossiers, and copilot
- `src/actions`: mutations and long-running research/enrichment operations
- `src/db`: Drizzle schema, queries, and database client
- `src/lib`: Gemini authentication, provider calls, and report processing
- `drizzle`: checked-in PostgreSQL migrations
- `e2e`: Playwright browser tests

## Runtime boundaries

The browser is untrusted. Authorization and validation belong in server
actions, route handlers, and database queries; hiding a control in the UI is
not authorization. Identifiers supplied by the browser must be checked against
the authenticated user's scope before a read or write.

The application server is the only component that may receive database or
provider credentials. Credentials must never be serialized into client
components or exposed through `NEXT_PUBLIC_` variables.

PostgreSQL is the system of record for leads, messages, research results, and
timeline events. Database credentials must be scoped to one environment. Test
and preview databases must never share credentials or data with production.

Google Gemini is an optional external processor. Live mode requires explicit
credentials and may incur cost. Synthetic mode must select a deterministic
provider implementation that performs no external AI request.

## Execution modes

- Local development: synthetic by default, isolated developer database
- Local test suite: synthetic provider, isolated PostgreSQL database, test
  routes enabled only for the Playwright process
- Preview: synthetic provider, dedicated non-production database, test routes
  disabled
- Live provider testing: explicit opt-in, isolated database, authorized Google
  project, never an automated test or preview environment

`APP_ENV`, `DATA_POLICY_MODE`, `DATABASE_DATA_CLASS`, `AI_PROVIDER_MODE`, and
the explicit operation gates make these boundaries visible. Deployment
validation must reject a preview that has live-provider credentials or
personal-data mode.

## Deployment trust boundaries

```text
Browser
  -> Next.js server components, actions, and route handlers
      -> PostgreSQL
      -> synthetic provider, or explicitly enabled Google Gemini
```

See [Data flow](data-flow.md), [Environment](environment.md), and
[Demo safety](demo-safety.md) for operational detail.
