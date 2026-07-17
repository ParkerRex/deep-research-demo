# Provenance inventory

This inventory records material that must be reviewed before public
redistribution. `Pending` means that no legal or provenance signoff is claimed.
The repository must not be published until each pending item is resolved,
replaced, or removed by an authorized maintainer.

## Project-authored material

- Application source and configuration
  - Location: `src`, root configuration, and database migrations
  - Claimed project license: Apache-2.0
  - Required evidence: contributor/owner authority and generated/copied-code
    review
  - Status: Pending maintainer provenance attestation
- Research and copilot prompts
  - Location: `prompts/deep-research.md` and prompt strings in source
  - Required evidence: author/source, rights, and disclosure of generated or
    adapted text
  - Status: Pending maintainer provenance attestation
- Product name, Aura Estates branding, and interface copy
  - Location: UI components, metadata, fixtures, and documentation
  - Required evidence: owner authorization and trademark review
  - Status: Pending; Apache-2.0 does not grant trademark rights
- Synthetic listings, people, messages, and research fixtures
  - Location: page data, seed actions, API test routes, and `e2e`
  - Required evidence: confirmation that records are invented and do not map to
    real people
  - Status: Pending maintainer data review

## Visual material

- Application favicon
  - Location: `src/app/favicon.ico`
  - Required evidence: original source, author, and redistribution terms
  - Status: Pending; replace before publication if origin cannot be established
- Inline SVG icon paths
  - Location: `src/components/Icons.tsx`
  - Required evidence: original source and license
  - Status: Pending; replace uncertain paths with imported Lucide icons
- Lucide icons
  - Source: `lucide-react`
  - Declared license: ISC
  - Status: Dependency metadata verified; notice review pending
- Geist and Geist Mono
  - Source: loaded through `next/font/google`
  - Expected upstream terms: SIL Open Font License 1.1
  - Status: Pending version/source and bundled-font verification
- Remote listing images
  - Source: `picsum.photos` URLs in the public UI
  - Required evidence: image-specific source and redistribution/display rights
  - Status: Pending; remote service availability is not provenance evidence
- Stock Next/Vercel starter SVGs
  - Former location: `public/file.svg`, `globe.svg`, `next.svg`, `vercel.svg`,
    and `window.svg`
  - Status: Removed because they were unused

## Community and third-party material

- Contributor Covenant 2.1
  - Location: `CODE_OF_CONDUCT.md`
  - License: Creative Commons Attribution 4.0
  - Attribution: retained in the document
- Direct and transitive packages
  - Source: `package.json`, `bun.lock`, and installed package metadata
  - Status: Automated policy check added; complete notice/legal review pending
  - Details: `THIRD_PARTY_NOTICES.md`

## Signoff record

Publication requires dated approval from the repository's authorized owner for:

- Apache-2.0 licensing authority and copyright ownership
- Every project-authored, generated, copied, commissioned, or adapted item
- Trademark and branding disposition
- Asset, font, image, prompt, fixture, and dependency notices
- Removal or replacement of every unresolved item above

No signoff has been recorded in this document.
