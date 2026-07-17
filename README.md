# Deep Research Demo

An experimental real-estate lead workflow built with Next.js 16, React 19,
Drizzle ORM, PostgreSQL, and Gemini. It demonstrates lead capture, a research
dossier, enrichment suggestions, and an agent-facing copilot.

This repository is a demonstration, not a production CRM. It processes sample
personal data and can call a paid external AI provider when explicitly placed
in live mode. Use synthetic data and an isolated database for development,
tests, and previews. Read [Demo safety](docs/demo-safety.md) and
[Privacy](PRIVACY.md) before deploying it.

## Quick start

Requirements:

- Bun 1.3.14
- PostgreSQL or a Neon development database
- Chromium for Playwright tests

Install and configure the project:

```sh
bun install --frozen-lockfile
cp .env.example .env.local
bunx drizzle-kit migrate
bun run dev
```

Open <http://localhost:3000>. The checked-in environment example defaults to
synthetic mode and contains no usable credentials. Set the database URLs to a
database created only for local development.

Google credentials are required only for deliberate live-provider testing.
Do not add them to pull-request CI or preview deployments.

## Checks

```sh
bunx biome ci .
bunx tsc --noEmit
bun run test:unit
bun run build
bunx playwright test
bun audit --audit-level=high
bun scripts/check-licenses.ts
```

Playwright requires an isolated migrated test database. Set `APP_ENV=test`,
`DATA_POLICY_MODE=synthetic`, `DATABASE_DATA_CLASS=synthetic`,
`AI_PROVIDER_MODE=disabled`, and `E2E_OPERATIONS_ENABLED=true` only for
that test process. See
[Development](docs/development.md) for the complete setup.

## Documentation

- [Architecture](docs/architecture.md)
- [Data flow](docs/data-flow.md)
- [Development](docs/development.md)
- [Environment variables](docs/environment.md)
- [Demo safety](docs/demo-safety.md)
- [Provenance inventory](docs/provenance.md)
- [Security policy](SECURITY.md)
- [Contributing](CONTRIBUTING.md)

## Publication status

Making a source repository public is not the same as approving a hosted
service. Before publication, maintainers must complete the provenance, privacy,
full-history secret scan, dependency-license, and security gates documented in
this repository. A successful CI run is not legal or privacy approval.

## License

The source is offered under the [Apache License 2.0](LICENSE), subject to the
third-party rights documented in [Third-party notices](THIRD_PARTY_NOTICES.md).
