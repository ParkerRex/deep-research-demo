"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { ensureDbSchema } from "@/db/ensure";
import { buyers, messages, threads, timelineEvents } from "@/db/schema";
import { shouldBackfillBuyerName } from "@/lib/deepResearchReport";
import { getGeminiRequestAuthHeaders } from "@/lib/gcpAuth";
import { requireActor } from "@/lib/security/auth";
import {
  buyerAccessWhere,
  requireBuyerAccess,
} from "@/lib/security/authorization";
import {
  assertBoundedJson,
  assertBoundedText,
  beginOperation,
  completeOperation,
  createOperationKey,
  failOperation,
  type OperationHandle,
  operationTimeoutSignal,
  recordOperationFailure,
} from "@/lib/security/operations";

// Initial prompt content from prompts/deep-research.md
const DEEP_RESEARCH_PROMPT = `
Role: Act as a Senior Luxury Real Estate Analyst.

Context: I am a real estate broker qualifying a high-value inbound lead.

The lead provided the email address: {{EMAIL}}.

I need to verify if this is a qualified buyer, understand their asset portfolio, and determine their housing requirements without running a formal credit check.

Task: Conduct a comprehensive "Buyer Qualification Dossier" based on the provided email. Use Gemini Deep Research to synthesize a plausible profile using publicly available signals and reasonable inferences.

Constraint Checklist & Confidence Score:
1. Use ONLY publicly available information.
2. If the individual is a public figure, summarize known asset data.
3. If the individual is a private citizen, outline the *strategy* or *likely indicators* found via the email domain and username format.
4. Do not violate user privacy policies (e.g., do not generate specific home addresses for non-public figures).

Please structure your response into the following detailed sections using Markdown:

### Section 1: Identity & Professional Profile
* **Name & Associations:** Identify the likely owner of this email.
* **Role & Workplace:** Analyze the domain and username. What does this imply about their seniority?
* **Professional History:** Summary of associated businesses, board memberships, or executive roles.

### Section 2: Asset & Buying Power Signal
* **Asset Estimation:** Based on public net worth data or salary bands, estimate their buying power.
* **Property Portfolio:** List known real estate holdings or types of properties they historically purchase.
* **Business Ventures:** List associated LLCs or major investments.

### Section 3: Household & Lifestyle Indicators (Housing Needs)
* **Demographics:** Infer household size based on public bios (e.g., children/spouse logic).
* **Location Preferences:** Based on work locations or recent news, where are they likely looking?

### Section 4: Social & Behavioral Analysis
* **Recent Activity:** Summarize recent public posts or news headlines that indicate a life event.
* **Authenticity Check:** What is the likelihood this lead is real vs. a prank?

### Section 5: Executive Summary
* **Verdict:** Is this a serious buyer? Yes/No.
* **Recommended Approach:** How should I reply?

Think step-by-step. First, analyze the email address itself for clues. Second, cross-reference with known public figures. Third, compile the data.
`;

const DEEP_RESEARCH_NAME_PROMPT = `
Role: Act as a Senior Luxury Real Estate Analyst.

Context: I am a real estate broker qualifying a high-value inbound lead.

The lead provided the name: {{NAME}}.
No email address was provided.

I need to verify if this is a qualified buyer, understand their asset portfolio, and determine their housing requirements without running a formal credit check.

Task: Conduct a comprehensive "Buyer Qualification Dossier" based on the provided name. Use Gemini Deep Research to synthesize a plausible profile using publicly available signals and reasonable inferences.

Constraint Checklist & Confidence Score:
1. Use ONLY publicly available information.
2. If the individual is a public figure, summarize known asset data.
3. If the individual is a private citizen, outline the *strategy* or *likely indicators* you would seek using public sources, without guessing private details.
4. Do not violate user privacy policies (e.g., do not generate specific home addresses for non-public figures).

Please structure your response into the following detailed sections using Markdown:

### Section 1: Identity & Professional Profile
* **Name & Associations:** Identify the likely person matching this name and any public associations (be explicit about ambiguity).
* **Role & Workplace:** Summarize publicly available role/workplace signals.
* **Professional History:** Summary of associated businesses, board memberships, or executive roles.

### Section 2: Asset & Buying Power Signal
* **Asset Estimation:** Based on public net worth data or salary bands, estimate their buying power.
* **Property Portfolio:** List known real estate holdings or types of properties they historically purchase.
* **Business Ventures:** List associated LLCs or major investments.

### Section 3: Household & Lifestyle Indicators (Housing Needs)
* **Demographics:** Infer household size based on public bios (e.g., children/spouse logic).
* **Location Preferences:** Based on work locations or recent news, where are they likely looking?

### Section 4: Social & Behavioral Analysis
* **Recent Activity:** Summarize recent public posts or news headlines that indicate a life event.
* **Authenticity Check:** What is the likelihood this lead is real vs. a prank?

### Section 5: Executive Summary
* **Verdict:** Is this a serious buyer? Yes/No.
* **Recommended Approach:** How should I reply?

Think step-by-step. First, disambiguate the name using public sources. Second, compile the most likely match and note uncertainty. Third, compile the data.
`;

type InteractionResponse = {
  id: string;
  status?: string;
  outputs?: { text?: string }[];
};

function toEmailSlug(text: string) {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 48);
}

function createPlaceholderEmail(args: { firstName: string; lastName: string }) {
  const base =
    `${toEmailSlug(args.firstName)}.${toEmailSlug(args.lastName)}`.replace(
      /^\.+|\.+$/g,
      "",
    ) || "contact";
  const nonce = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${base}+${nonce}@no-email.invalid`;
}

async function createDeepResearchInteraction(input: string) {
  assertBoundedText(input, 32_768);
  const auth = await getGeminiRequestAuthHeaders();
  const body = assertBoundedJson(
    {
      input,
      agent: "deep-research-pro-preview-12-2025",
      background: true,
    },
    40_960,
  );
  const res = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/interactions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...auth.headers,
      },
      body,
      signal: operationTimeoutSignal(),
    },
  );
  if (!res.ok) {
    console.error("[deep-research] create failed", { status: res.status });
    throw new Error("Provider request failed");
  }
  const response = (await res.json()) as InteractionResponse;
  assertBoundedJson(response, 65_536);
  assertBoundedText(response.id, 256);
  return response;
}

export async function checkLeadEmail(rawEmail: string) {
  await requireActor();
  assertBoundedText(rawEmail, 254);
  return { exists: false };
}

export async function createLead(formData: FormData) {
  const actor = await requireActor();
  await ensureDbSchema();
  const emailValue = formData.get("email");
  const firstNameValue = formData.get("firstName");
  const lastNameValue = formData.get("lastName");
  const listingIdValue = formData.get("listingId");
  const listingAddressValue = formData.get("listingAddress");

  const submittedEmail =
    typeof emailValue === "string" ? emailValue.trim().toLowerCase() : "";
  const submittedFirstName =
    typeof firstNameValue === "string" ? firstNameValue.trim() : "";
  const submittedLastName =
    typeof lastNameValue === "string" ? lastNameValue.trim() : "";
  const listingId = typeof listingIdValue === "string" ? listingIdValue : "";
  const listingAddress =
    typeof listingAddressValue === "string" ? listingAddressValue.trim() : "";

  if (submittedEmail) assertBoundedText(submittedEmail, 254);
  if (submittedFirstName) assertBoundedText(submittedFirstName, 100);
  if (submittedLastName) assertBoundedText(submittedLastName, 100);
  if (listingId) assertBoundedText(listingId, 128);
  if (listingAddress) assertBoundedText(listingAddress, 500);

  const hasEmail = Boolean(submittedEmail);
  const hasFullName = Boolean(submittedFirstName && submittedLastName);
  if (!hasEmail && !hasFullName) {
    throw new Error("Email or full name is required");
  }
  if (hasEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(submittedEmail)) {
    throw new Error("Invalid lead details");
  }
  if (
    hasFullName &&
    (!/^[\p{L}\p{M} .'-]+$/u.test(submittedFirstName) ||
      !/^[\p{L}\p{M} .'-]+$/u.test(submittedLastName))
  ) {
    throw new Error("Invalid lead details");
  }

  const email = hasEmail
    ? submittedEmail
    : createPlaceholderEmail({
        firstName: submittedFirstName,
        lastName: submittedLastName,
      });

  // 1. Create (or reuse) the Buyer record in DB.
  // Prod 500s commonly happen here due to the unique constraint on buyers.email.
  // Make this idempotent: if the email already exists, reuse it and continue the flow.
  const existingBuyer = await db.query.buyers.findFirst({
    where: and(eq(buyers.email, email), buyerAccessWhere(actor)),
  });
  if (existingBuyer) {
    await requireBuyerAccess({
      actor,
      buyerId: existingBuyer.id,
      permission: "mutate",
    });
  }

  const alreadyExisted = Boolean(existingBuyer);
  const shouldUpdateBuyerName = Boolean(
    existingBuyer &&
      (submittedFirstName || submittedLastName) &&
      shouldBackfillBuyerName({
        currentFirstName: existingBuyer.firstName,
        currentLastName: existingBuyer.lastName,
      }),
  );

  const [newBuyer] = existingBuyer
    ? [
        existingBuyer.assets &&
        existingBuyer.strategy &&
        existingBuyer.researchProgress &&
        !shouldUpdateBuyerName
          ? existingBuyer
          : await (async () => {
              const [updated] = await db
                .update(buyers)
                .set({
                  ...(shouldUpdateBuyerName
                    ? {
                        firstName:
                          submittedFirstName || existingBuyer.firstName,
                        lastName: submittedLastName || existingBuyer.lastName,
                      }
                    : {}),
                  // Only initialize missing flexible fields; avoid clobbering real data.
                  assets:
                    existingBuyer.assets ??
                    ({
                      estimatedNetWorth: "Analyzing...",
                      buyingPower: "Medium",
                      vehicles: [],
                    } as const),
                  strategy:
                    existingBuyer.strategy ??
                    ({
                      compliment: "",
                      commonGround: "",
                      suggestedApproach: "",
                    } as const),
                  researchProgress:
                    existingBuyer.researchProgress ??
                    ({
                      osint: "scanning",
                      gemini: "pending",
                      logs: ["Lead captured", "Deep Research initiated"],
                    } as const),
                  updatedAt: new Date(),
                })
                .where(eq(buyers.id, existingBuyer.id))
                .returning();
              return updated;
            })(),
      ]
    : await db
        .insert(buyers)
        .values({
          workspaceId: actor.workspaceId,
          ownerUserId: actor.userId,
          email,
          firstName: submittedFirstName || "Researching...", // Placeholder until we parse or user updates
          lastName: submittedLastName || "",
          status: "lead",
          intent: "buy", // Default
          assets: {
            estimatedNetWorth: "Analyzing...",
            buyingPower: "Medium",
            vehicles: [],
          },
          strategy: { compliment: "", commonGround: "", suggestedApproach: "" },
          researchProgress: {
            osint: "scanning",
            gemini: "pending",
            logs: ["Lead captured", "Deep Research initiated"],
          },
        })
        .returning();

  // 2. Create (or reuse) the "Deep Research" Thread (avoid duplicates on repeat submissions).
  const existingResearchThread = await db.query.threads.findFirst({
    where: and(
      eq(threads.buyerId, newBuyer.id),
      eq(threads.title, "Deep Research Dossier"),
    ),
  });

  const [researchThread] = existingResearchThread
    ? [existingResearchThread]
    : await db
        .insert(threads)
        .values({
          buyerId: newBuyer.id,
          title: "Deep Research Dossier",
          type: "research",
        })
        .returning();

  // 2a. Create (or reuse) the Enrichment thread up-front so the UI can show the next step.
  const existingEnrichmentThread = await db.query.threads.findFirst({
    where: and(
      eq(threads.buyerId, newBuyer.id),
      eq(threads.title, "Profile Enrichment"),
    ),
  });

  if (!existingEnrichmentThread) {
    const [enrichmentThread] = await (async () => {
      try {
        return await db
          .insert(threads)
          .values({
            buyerId: newBuyer.id,
            title: "Profile Enrichment",
            type: "enrichment",
          })
          .returning();
      } catch {
        // Back-compat: some DBs may not have the enum value yet.
        return await db
          .insert(threads)
          .values({
            buyerId: newBuyer.id,
            title: "Profile Enrichment",
            type: "chat",
          })
          .returning();
      }
    })();

    await db.insert(messages).values({
      threadId: enrichmentThread.id,
      role: "system",
      content: "Waiting for the dossier to complete before enrichment…",
    });
  }

  // 2b. Add Timeline Inquiry Event
  if (listingId) {
    const description = listingAddress
      ? `Inquired about ${listingAddress}`
      : `Inquired about listing ${listingId}`;
    await db.insert(timelineEvents).values({
      buyerId: newBuyer.id,
      type: "inquiry",
      description,
    });
  }

  let operation: OperationHandle | undefined;
  try {
    operation = await beginOperation({
      actor,
      operation: "deep-research-start",
      buyerId: newBuyer.id,
      idempotencyKey: createOperationKey([
        "deep-research-start",
        actor.workspaceId,
        newBuyer.id,
      ]),
      reserveUnits: 20,
    });
    if (!operation.replayed) {
      const filledPrompt = hasEmail
        ? DEEP_RESEARCH_PROMPT.replace("{{EMAIL}}", email)
        : DEEP_RESEARCH_NAME_PROMPT.replace(
            "{{NAME}}",
            `${submittedFirstName} ${submittedLastName}`.trim(),
          );
      const initialInteraction =
        await createDeepResearchInteraction(filledPrompt);

      console.info("[deep-research] interaction queued", {
        status: initialInteraction.status ?? "unknown",
        outputsCount: initialInteraction.outputs?.length ?? 0,
      });
      await db.insert(messages).values({
        threadId: researchThread.id,
        role: "system",
        content: `Deep Research started (interaction: ${initialInteraction.id}).`,
      });

      const currentProgress = newBuyer.researchProgress;
      if (currentProgress) {
        await db
          .update(buyers)
          .set({
            researchProgress: {
              ...currentProgress,
              osint: "scanning",
              gemini: "analyzing",
              logs: [...currentProgress.logs, "Deep Research queued"].slice(
                -80,
              ),
            },
            updatedAt: new Date(),
          })
          .where(eq(buyers.id, newBuyer.id));
      }
      await completeOperation(operation, {
        interactionId: initialInteraction.id,
        status: initialInteraction.status ?? "queued",
      });
    }
  } catch (error) {
    if (operation && !operation.replayed) {
      await failOperation(operation, error);
    }
    recordOperationFailure("deep-research-start", error);
    const currentProgress = newBuyer.researchProgress;
    if (currentProgress) {
      await db
        .update(buyers)
        .set({
          researchProgress: {
            ...currentProgress,
            gemini: "pending",
            logs: [...currentProgress.logs, "Deep Research unavailable"].slice(
              -80,
            ),
          },
          updatedAt: new Date(),
        })
        .where(eq(buyers.id, newBuyer.id));
    }
  }

  // 5. Revalidate and return info to client (client decides navigation/message).
  revalidatePath("/dashboard");
  return { leadId: newBuyer.id, alreadyExisted };
}
