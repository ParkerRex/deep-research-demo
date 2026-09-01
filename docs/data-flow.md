# Data flow

## Public lead capture

1. The browser renders sample property listings.
2. A visitor selects a listing and submits contact details.
3. A server action validates and stores the lead, property interest, and
   timeline event in PostgreSQL.
4. The visitor is redirected to the dashboard demonstration.
5. Research and enrichment work may start for that lead.

Contact details and property interests are personal data. A public deployment
must not assume that submitting an email authorizes unrelated research or the
collection of additional information.

## Research and enrichment

1. The server reads the selected lead and related records from PostgreSQL.
2. Synthetic mode returns deterministic fixture content without a network
   provider call.
3. Live-provider mode creates a prompt from lead context and sends it to
   Google Gemini using server-side OAuth credentials.
4. The server parses the response and stores dossier, enrichment, message, and
   timeline records.
5. Server-rendered and client dashboard components display the results.

Live-provider payloads may contain names, contact information, property
interests, and other lead context. Review provider terms and minimize fields
before using this mode with non-synthetic data.

## Copilot

1. The browser sends a message and selected lead identifier to the server.
2. The server verifies authentication and access to the lead.
3. The selected provider generates a response or structured update proposal.
4. The server stores messages and applies only authorized, validated updates.

## Test and preview data

Playwright may use test-only seed and cleanup routes. Those routes must require
an explicit test flag, synthetic data mode, a non-production runtime, and the
same authorization expected by the scenario. They must return not found or
forbidden in production and previews.

Browser tests use a dedicated synthetic PostgreSQL database. Previews use a
separate synthetic database with scoped credentials. Neither may receive Google
credentials or a production database URL.

## Logs and observability

Application, hosting, database, and provider systems may retain request
metadata and errors. Do not log credentials, raw service-account JSON, complete
prompts containing personal data, or complete provider responses. Define log
retention and access before operating a hosted service.
