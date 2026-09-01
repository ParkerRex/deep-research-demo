# Security policy

## Reporting a vulnerability

Please report suspected vulnerabilities through a
[private GitHub security advisory](https://github.com/ParkerRex/deep-research-demo/security/advisories/new).
Do not open a public issue, discussion, or pull request containing exploit
details, credentials, personal data, or a working proof of concept.

Include the affected revision, impact, reproduction steps, and any suggested
mitigation. Use synthetic data and redact credentials from attachments.

Maintainers will acknowledge a complete report when practical, investigate its
impact, and coordinate remediation and disclosure with the reporter. Response
or remediation timelines cannot be guaranteed. Do not test against systems or
data you do not own or have permission to use.

## Supported versions

This project is pre-release. Only the latest commit on the default branch is
eligible for security fixes. There are no supported production releases yet.

## Security boundaries

The project is a demonstration and is not approved for production personal
data. Preview and test environments must use synthetic data, an isolated
database, and no live AI-provider credentials. See [Demo safety](docs/demo-safety.md)
and [Privacy](PRIVACY.md).
