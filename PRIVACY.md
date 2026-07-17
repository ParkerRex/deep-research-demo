# Privacy information

This document describes the demonstration repository's data flows. It is not a
production privacy notice and does not establish that any hosted deployment
complies with a particular law. A deployer must complete a legal and privacy
review, publish deployment-specific contact and retention information, and
obtain any required consent before accepting real personal data.

## Data the demo can process

- Lead contact details, including email address, phone number, and name
- Property interests and listing interactions
- Household, employment, financial, social, and property information returned
  by research or entered into the demo
- Copilot messages, generated dossiers, enrichment suggestions, and activity
  timeline events
- Normal application and infrastructure logs

Some of these categories may be sensitive. Do not enter real personal data in
development, tests, CI, or previews.

## Where data can go

The application stores lead and research records in the configured PostgreSQL
database. In live-provider mode, prompt content and lead context may be sent to
Google's Gemini service. A hosted deployment may additionally process logs and
request metadata through its hosting and database providers. The deployer is
responsible for identifying its processors, regions, terms, and transfer
mechanisms.

Synthetic mode must not call a live AI provider. Preview and CI deployments
must use a dedicated synthetic database and must not contain Google or
production database credentials.

## Retention and deletion

The repository does not define a production retention schedule or an automated
end-user deletion process. Test cleanup routes are development controls, not a
privacy-rights interface. Before hosting the application for others, define and
implement retention, export, correction, and deletion procedures appropriate
to the deployment.

## Publication gates

Before any public hosted demo accepts user input, the maintainer must document:

- The accountable operator and privacy contact
- Purposes and lawful basis for each data category
- Provider and subprocessor terms
- Geographic storage and transfer details
- Retention and deletion periods
- User notice, consent, access, correction, and deletion mechanisms
- Logging, access control, incident response, and breach-notification practices

No privacy or legal signoff is recorded by this file.
