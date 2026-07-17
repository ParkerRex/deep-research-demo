# Contributing

Thank you for improving Deep Research Demo.

## Before opening a change

- Search existing issues and pull requests.
- Open an issue before a large behavioral or architectural change.
- Never include real credentials, personal data, private research results, or
  confidential infrastructure details.
- Use synthetic fixtures and an isolated local database.
- Report vulnerabilities according to [SECURITY.md](SECURITY.md), not in a
  public issue.

## Local checks

Follow [Development](docs/development.md), then run:

```sh
bun install --frozen-lockfile
bunx biome ci .
bunx tsc --noEmit
bun run build
bunx playwright test
bun audit --audit-level=high
bun scripts/check-licenses.ts
```

Add focused tests for behavior changes. Keep pull requests small, explain the
user-visible effect, and call out migrations, new data flows, provider calls,
or security implications.

## Provenance

Contributors must have the right to submit their code, copy, prompts, fixtures,
and assets. Record new third-party material in
[docs/provenance.md](docs/provenance.md) and update
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) when required. Do not add
generated or copied material if its origin and redistribution rights cannot be
explained.

Unless explicitly stated otherwise, a contribution intentionally submitted for
inclusion in this project is provided under the Apache License 2.0, consistent
with section 5 of that license.

## Conduct

Participation is governed by [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
