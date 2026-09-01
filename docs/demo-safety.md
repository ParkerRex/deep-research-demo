# Demo safety

This project illustrates an interface and workflow. It is not a production
CRM, identity system, background-investigation service, or privacy-compliant
research product.

## Safe defaults

- Use invented names, addresses, listings, messages, and research output.
- Use a database created for one developer, test run, or preview environment.
- Keep `DATA_POLICY_MODE=synthetic`, `DATABASE_DATA_CLASS=synthetic`, and
  `AI_PROVIDER_MODE=disabled`. Use `synthetic-only` only for an explicit
  provider-integration test with a deterministic synthetic adapter.
- Keep `E2E_OPERATIONS_ENABLED=false` except inside an isolated E2E process.
- Do not configure Google credentials in automated tests or preview environments.
- Never copy a production database into a demo or test environment.

## External provider risk

Live Gemini calls transmit prompt content to Google, depend on provider
availability, and may incur charges. Generated research can be inaccurate,
outdated, biased, or about the wrong person. Do not treat it as verified fact
or use it for eligibility, housing, credit, employment, legal, or safety
decisions.

## Personal data

The UI can collect contact and property-interest data and can display inferred
household, financial, employment, and social information. These flows require
deployment-specific notice, purpose limitation, access controls, retention,
deletion, and legal review before real people use them. See
[PRIVACY.md](../PRIVACY.md).

## Publication checklist

Before making the repository public:

- Complete the provenance inventory and resolve every unverified item.
- Run the local publication checks, including full-history Gitleaks and PII scans.
- Rotate any credential ever committed before considering history rewriting.
- Pass dependency audit and license-policy checks.
- Confirm security controls and synthetic preview behavior.

Before hosting a public demo:

- Complete a deployment-specific security and privacy review.
- Configure authentication, object-level authorization, rate limiting, abuse
  controls, retention, and deletion.
- Confirm production, preview, and test secrets are separately scoped.
- Publish operator contact and provider disclosures.

These are publication gates. Their presence in documentation is not evidence
that review or signoff has occurred.
