# Third-party notices

This project depends on third-party software and content. The Apache License
2.0 for this repository does not replace the licenses of those materials.

The list below is derived from direct dependency metadata installed from the
current Bun lockfile. It is a review aid, not legal approval. Transitive
dependencies and any binaries included in a distributed build must also retain
their required copyright, license, source-offer, and attribution notices.

## Runtime dependencies

- `@google/genai` — Apache-2.0
- `@neondatabase/serverless` — MIT
- `drizzle-orm` — Apache-2.0
- `google-auth-library` — Apache-2.0
- `lucide-react` — ISC
- `next` — MIT
- `react` — MIT
- `react-dom` — MIT
- `react-markdown` — MIT
- `remark-gfm` — MIT

## Development dependencies

- `@biomejs/biome` — MIT OR Apache-2.0
- `@playwright/test` — Apache-2.0
- `@tailwindcss/postcss` — MIT
- `@types/node`, `@types/react`, and `@types/react-dom` — MIT
- `dotenv` — BSD-2-Clause
- `drizzle-kit` — MIT
- `tailwindcss` — MIT
- `typescript` — Apache-2.0

## Other material

- Contributor Covenant 2.1 is licensed under Creative Commons Attribution 4.0.
  Attribution is retained in `CODE_OF_CONDUCT.md`.
- Lucide icon artwork is provided under the ISC license through
  `lucide-react`.
- Geist and Geist Mono font files are expected to be governed by the SIL Open
  Font License 1.1. The exact font artifact and bundled license must be
  verified before redistribution.
- Sharp distributions may include libvips binaries under LGPL-3.0-or-later.
  Any packaged deployment must be reviewed for the corresponding license and
  source/relocation obligations.
- Remote Picsum listing images and `src/app/favicon.ico` remain unresolved in
  `docs/provenance.md` and are publication blockers.

## Maintaining this file

Run `bun scripts/check-licenses.ts` after every lockfile update. Resolve every
unknown or disallowed declaration. Before publishing a source archive,
container, standalone Next.js output, or other binary distribution, inspect the
actual artifact and include the complete notices and license texts required by
everything it contains.

No dependency, asset, or font license signoff is recorded by this file.
