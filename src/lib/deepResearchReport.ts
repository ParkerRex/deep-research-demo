export type DeepResearchBackfill = {
  firstName: string;
  lastName: string;
  verdictYes: boolean | null;
};

function normalizeInlineText(text: string) {
  return text
    .replace(/\r/g, "")
    .replace(/\*\*/g, "")
    .replace(/\*/g, "")
    .replace(/`/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function splitHumanName(fullName: string): {
  firstName: string;
  lastName: string;
} {
  const cleaned = normalizeInlineText(fullName)
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/[,/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const tokens = cleaned
    .split(" ")
    .map((t) => t.trim())
    .filter(Boolean)
    // avoid obviously-not-a-name tokens
    .filter((t) => !/^https?:/i.test(t));

  if (tokens.length === 0) return { firstName: "", lastName: "" };

  const suffixes = new Set(["jr", "jr.", "sr", "sr.", "ii", "iii", "iv"]);
  const filtered = tokens.filter((t) => !suffixes.has(t.toLowerCase()));

  if (filtered.length === 1)
    return { firstName: filtered[0] ?? "", lastName: "" };

  return {
    firstName: filtered[0] ?? "",
    lastName: filtered[filtered.length - 1] ?? "",
  };
}

function extractAfterLabel(text: string, label: string) {
  // Match patterns like:
  // * **Label:** value
  // - **Label:** value
  // **Label:** value
  const re = new RegExp(
    String.raw`(?:^|\n)\s*(?:[-*]\s*)?(?:\*\*)?${label}(?:\*\*)?\s*:\s*([^\n]+)`,
    "i",
  );
  const match = text.match(re);
  return match?.[1]?.trim() ?? null;
}

export function getBackfillFromDeepResearchReport(args: {
  email: string;
  reportText: string;
}): DeepResearchBackfill {
  const nameLine =
    extractAfterLabel(args.reportText, "Name & Associations") ??
    extractAfterLabel(args.reportText, "Name") ??
    null;

  let firstName = "";
  let lastName = "";

  if (nameLine) {
    const normalized = normalizeInlineText(nameLine);

    // If the line just repeats the email or a non-answer, ignore.
    const looksLikeEmail = /@/.test(normalized);
    const looksUnknown =
      /\b(unknown|n\/?a|not\s+available|unable\s+to\s+determine)\b/i.test(
        normalized,
      );

    if (!looksUnknown && !looksLikeEmail) {
      const split = splitHumanName(normalized);
      firstName = split.firstName;
      lastName = split.lastName;
    }
  }

  if (!firstName.trim()) {
    // Your chosen fallback: show email so the UI resolves.
    firstName = args.email;
    lastName = "";
  }

  const verdictLine = extractAfterLabel(args.reportText, "Verdict");
  let verdictYes: boolean | null = null;
  if (verdictLine) {
    if (/\byes\b/i.test(verdictLine)) verdictYes = true;
    else if (/\bno\b/i.test(verdictLine)) verdictYes = false;
  }

  return { firstName, lastName, verdictYes };
}

export function shouldBackfillBuyerName(args: {
  currentFirstName: string;
  currentLastName: string;
}) {
  const fn = args.currentFirstName.trim();
  const ln = args.currentLastName.trim();
  const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fn);
  return (
    fn === "Researching..." ||
    fn === "" ||
    looksLikeEmail ||
    (fn === "Unknown" && ln === "")
  );
}
