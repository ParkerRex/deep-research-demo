const RESERVED_EMAIL_DOMAINS = new Set([
  "example.com",
  "example.org",
  "example.net",
  "example.invalid",
]);

export function isReservedEmail(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const separator = normalizedEmail.lastIndexOf("@");
  if (separator < 1 || separator === normalizedEmail.length - 1) return false;
  return RESERVED_EMAIL_DOMAINS.has(normalizedEmail.slice(separator + 1));
}

export function createSyntheticIdentity(prefix = "demo") {
  const identifier = crypto.randomUUID();
  const safePrefix = prefix.toLowerCase().replace(/[^a-z0-9-]/g, "-");
  return {
    email: `${safePrefix}-${identifier}@example.invalid`,
    firstName: "Demo",
    lastName: `Buyer ${identifier.slice(0, 8)}`,
  };
}

export const syntheticDemoBuyer = {
  email: "demo-buyer@example.invalid",
  firstName: "Demo",
  lastName: "Buyer",
  placeOfWork: "Example Holdings",
  jobTitle: "Fictional Portfolio Manager",
  assets: {
    estimatedNetWorth: "Synthetic high-value range",
    buyingPower: "High" as const,
    vehicles: ["Example electric coupe", "Example utility vehicle"],
  },
  strategy: {
    compliment: "This is a fictional profile used to demonstrate the workflow.",
    commonGround: "Sample sustainable architecture interests.",
    suggestedApproach:
      "Use this synthetic record to explore the interface without profiling a real person.",
  },
  researchProgress: {
    osint: "complete" as const,
    gemini: "complete" as const,
    logs: [
      "Loaded synthetic identity fixture",
      "Loaded fictional asset signals",
      "No real-person research performed",
    ],
  },
};

export const syntheticDemoDossier = `## Synthetic Demo Report

This record is entirely fictional. It does not describe or profile a real person.

### Identity

- **Subject:** Demo Buyer
- **Organization:** Example Holdings
- **Role:** Fictional Portfolio Manager

### Sample signals

- All identity, asset, and property signals are synthetic fixtures.
- No external research provider was used to create this report.

### Suggested demo workflow

Explore the dashboard, timeline, and copilot interface using this synthetic record.`;
