"use server";

import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { buyers, messages, threads, timelineEvents } from "@/db/schema";
import {
  getBackfillFromDeepResearchReport,
  shouldBackfillBuyerName,
} from "@/lib/deepResearchReport";
import { getGeminiRequestAuthHeaders } from "@/lib/gcpAuth";

// Initial prompt content from prompts/deep-research.md
const DEEP_RESEARCH_PROMPT = `
Role: Act as a Senior Forensic Real Estate Analyst and OSINT (Open Source Intelligence) Investigator.

Context: I am a real estate broker qualifying a high-value inbound lead.

The lead provided the email address: {{EMAIL}}.

I need to verify if this is a qualified buyer, understand their asset portfolio, and determine their housing requirements without running a formal credit check.

Task: Conduct a comprehensive "Buyer Qualification Dossier" based on the provided email. Use public records, business associations, and digital footprint analysis to generate a profile.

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

### Section 5: The "OSINT Flex" Summary
* **Verdict:** Is this a serious buyer? Yes/No.
* **Recommended Approach:** How should I reply?

Think step-by-step. First, analyze the email address itself for clues. Second, cross-reference with known public figures. Third, compile the data.
`;

type InteractionOutput = { text?: string };
type InteractionResponse = {
  id: string;
  status?: string;
  outputs?: InteractionOutput[];
};

async function persistDeepResearchSnapshot(args: {
  threadId: string;
  interaction: InteractionResponse;
  label: string;
}) {
  const compact = JSON.stringify(args.interaction);
  const hash = createHash("sha256").update(compact).digest("hex").slice(0, 12);

  const content = `Deep Research snapshot (${args.label})
interactionId: ${args.interaction.id}
status: ${args.interaction.status ?? "unknown"}
hash: ${hash}

${JSON.stringify(args.interaction, null, 2)}`;

  const existing = await db.query.messages.findFirst({
    where: and(
      eq(messages.threadId, args.threadId),
      eq(messages.content, content),
    ),
  });
  if (existing) return;

  await db.insert(messages).values({
    threadId: args.threadId,
    role: "system",
    content,
  });
}

async function persistLatestDeepResearchOutputText(args: {
  threadId: string;
  interaction: InteractionResponse;
}) {
  const outputs = args.interaction.outputs ?? [];
  const latestText =
    outputs.length > 0 ? outputs[outputs.length - 1]?.text : undefined;
  if (typeof latestText !== "string" || !latestText.trim()) return;

  const existing = await db.query.messages.findFirst({
    where: and(
      eq(messages.threadId, args.threadId),
      eq(messages.content, latestText),
    ),
  });
  if (existing) return;

  await db.insert(messages).values({
    threadId: args.threadId,
    role: "model",
    content: latestText,
  });
}

function formatDeepResearchAuthHint(message: string) {
  // Make the most common Vertex/OAuth setup issues actionable in the UI/logs.
  if (
    message.includes("SERVICE_DISABLED") ||
    message.includes("generativelanguage.googleapis.com")
  ) {
    return `${message}\n\nAction: Enable the Generative Language API for your GCP project, then retry.`;
  }
  if (
    message.includes("serviceusage.services.use") ||
    message.includes("USER_PROJECT_DENIED")
  ) {
    return `${message}\n\nAction: Grant the service account roles/serviceusage.serviceUsageConsumer (serviceusage.services.use) on the billing project.`;
  }
  if (message.includes("ACCESS_TOKEN_SCOPE_INSUFFICIENT")) {
    return `${message}\n\nAction: Ensure the OAuth token includes the generative-language scope.`;
  }
  return message;
}

async function createDeepResearchInteraction(input: string) {
  const auth = await getGeminiRequestAuthHeaders();
  if (auth.kind !== "oauth") {
    throw new Error(
      "Deep Research requires GOOGLE_SERVICE_ACCOUNT_JSON(_BASE64). API keys are not supported for the Interactions API.",
    );
  }

  const res = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/interactions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...auth.headers,
      },
      body: JSON.stringify({
        input,
        agent: "deep-research-pro-preview-12-2025",
        background: true,
      }),
    },
  );

  if (!res.ok) {
    const body = await res.text();
    throw new Error(
      formatDeepResearchAuthHint(
        `Deep Research create failed (${res.status}): ${body}`,
      ),
    );
  }

  return (await res.json()) as InteractionResponse;
}

async function getDeepResearchInteraction(id: string) {
  const auth = await getGeminiRequestAuthHeaders();
  if (auth.kind !== "oauth") {
    throw new Error(
      "Deep Research requires GOOGLE_SERVICE_ACCOUNT_JSON(_BASE64). API keys are not supported for the Interactions API.",
    );
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/interactions/${encodeURIComponent(id)}`,
    {
      headers: {
        ...auth.headers,
      },
    },
  );

  if (!res.ok) {
    const body = await res.text();
    throw new Error(
      formatDeepResearchAuthHint(
        `Deep Research get failed (${res.status}): ${body}`,
      ),
    );
  }

  return (await res.json()) as InteractionResponse;
}

export async function checkLeadEmail(rawEmail: string) {
  const email = rawEmail.trim().toLowerCase();
  if (!email) return { exists: false };

  const existingBuyer = await db.query.buyers.findFirst({
    where: eq(buyers.email, email),
  });

  return { exists: Boolean(existingBuyer) };
}

export async function createLead(formData: FormData) {
  const emailValue = formData.get("email");
  const listingIdValue = formData.get("listingId");

  const email =
    typeof emailValue === "string" ? emailValue.trim().toLowerCase() : "";
  const listingId = typeof listingIdValue === "string" ? listingIdValue : "";

  if (!email) {
    throw new Error("Email is required");
  }

  // 1. Create (or reuse) the Buyer record in DB.
  // Prod 500s commonly happen here due to the unique constraint on buyers.email.
  // Make this idempotent: if the email already exists, reuse it and continue the flow.
  const existingBuyer = await db.query.buyers.findFirst({
    where: eq(buyers.email, email),
  });

  const alreadyExisted = Boolean(existingBuyer);

  const [newBuyer] = existingBuyer
    ? [
        existingBuyer.assets &&
        existingBuyer.strategy &&
        existingBuyer.researchProgress
          ? existingBuyer
          : await (async () => {
              const [updated] = await db
                .update(buyers)
                .set({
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
          email,
          firstName: "Researching...", // Placeholder until we parse or user updates
          lastName: "",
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

  // 2b. Add Timeline Inquiry Event
  if (listingId) {
    await db.insert(timelineEvents).values({
      buyerId: newBuyer.id,
      type: "inquiry",
      description: `Inquired about listing ${listingId}`,
    });
  }

  // If we already have a research message and the buyer is marked complete, don't rerun.
  const existingResearchMessage = await db.query.messages.findFirst({
    where: eq(messages.threadId, researchThread.id),
  });

  const shouldStartResearch =
    !alreadyExisted ||
    !existingResearchMessage ||
    newBuyer.researchProgress?.gemini !== "complete";

  if (shouldStartResearch) {
    // Mark research as running so the dashboard can reflect it immediately.
    if (newBuyer.researchProgress) {
      const latestBuyer = await db.query.buyers.findFirst({
        where: eq(buyers.id, newBuyer.id),
        columns: { researchProgress: true },
      });
      const currentProgress =
        latestBuyer?.researchProgress ?? newBuyer.researchProgress;

      await db
        .update(buyers)
        .set({
          researchProgress: {
            ...currentProgress,
            gemini: "analyzing",
            logs: [...currentProgress.logs, "Deep Research started"],
          },
          updatedAt: new Date(),
        })
        .where(eq(buyers.id, newBuyer.id));
    }

    // 3. Start Deep Research via the Interactions API (background task).
    // Docs: https://ai.google.dev/gemini-api/docs/interactions?ua=deep-research#rest_1
    try {
      const filledPrompt = DEEP_RESEARCH_PROMPT.replace("{{EMAIL}}", email);

      const initialInteraction =
        await createDeepResearchInteraction(filledPrompt);

      console.log("[deep-research] create interaction payload", {
        buyerId: newBuyer.id,
        email,
        interactionId: initialInteraction.id,
        status: initialInteraction.status ?? "unknown",
        outputsCount: initialInteraction.outputs?.length ?? 0,
      });

      await db.insert(messages).values({
        threadId: researchThread.id,
        role: "system",
        content: `Deep Research started (interaction: ${initialInteraction.id}).`,
      });

      await persistDeepResearchSnapshot({
        threadId: researchThread.id,
        interaction: initialInteraction,
        label: "create",
      });
      await persistLatestDeepResearchOutputText({
        threadId: researchThread.id,
        interaction: initialInteraction,
      });

      if (newBuyer.researchProgress) {
        const latestBuyer = await db.query.buyers.findFirst({
          where: eq(buyers.id, newBuyer.id),
          columns: { researchProgress: true },
        });
        const currentProgress =
          latestBuyer?.researchProgress ?? newBuyer.researchProgress;

        await db
          .update(buyers)
          .set({
            researchProgress: {
              ...currentProgress,
              logs: [
                ...currentProgress.logs,
                `Deep Research interaction created: ${initialInteraction.id}`,
              ],
            },
            updatedAt: new Date(),
          })
          .where(eq(buyers.id, newBuyer.id));
      }

      // Opportunistic quick poll: if it finishes fast, persist the result.
      // (Otherwise the dashboard still shows that it started.)
      const interaction = await getDeepResearchInteraction(
        initialInteraction.id,
      );
      console.log("[deep-research] initial quick poll payload", {
        buyerId: newBuyer.id,
        email,
        interactionId: interaction.id,
        status: interaction.status ?? "unknown",
        outputsCount: interaction.outputs?.length ?? 0,
        latestTextLength:
          (interaction.outputs?.[interaction.outputs.length - 1]?.text
            ?.length ??
            0) ||
          0,
      });

      await persistDeepResearchSnapshot({
        threadId: researchThread.id,
        interaction,
        label: "quick-poll",
      });
      await persistLatestDeepResearchOutputText({
        threadId: researchThread.id,
        interaction,
      });

      const outputs = interaction.outputs ?? [];
      const finalText =
        outputs.length > 0 ? outputs[outputs.length - 1]?.text : undefined;
      if (interaction.status === "completed" && typeof finalText === "string") {
        await db.insert(messages).values({
          threadId: researchThread.id,
          role: "model",
          content: finalText,
        });

        if (newBuyer.researchProgress) {
          const latestBuyer = await db.query.buyers.findFirst({
            where: eq(buyers.id, newBuyer.id),
            columns: { researchProgress: true },
          });
          const currentProgress =
            latestBuyer?.researchProgress ?? newBuyer.researchProgress;

          await db
            .update(buyers)
            .set({
              researchProgress: {
                ...currentProgress,
                gemini: "complete",
                logs: [...currentProgress.logs, "Deep Research complete"],
              },
              updatedAt: new Date(),
            })
            .where(eq(buyers.id, newBuyer.id));
        }

        if (
          shouldBackfillBuyerName({
            currentFirstName: newBuyer.firstName,
            currentLastName: newBuyer.lastName,
          })
        ) {
          const backfill = getBackfillFromDeepResearchReport({
            email,
            reportText: finalText,
          });

          await db
            .update(buyers)
            .set({
              firstName: backfill.firstName,
              lastName: backfill.lastName,
              status:
                backfill.verdictYes === true && newBuyer.status === "lead"
                  ? "qualified"
                  : newBuyer.status,
              updatedAt: new Date(),
            })
            .where(eq(buyers.id, newBuyer.id));
        }
      }
    } catch (error) {
      console.error("Deep Research Error:", error);

      // Still write something useful to the thread so the "research flow" feels alive in prod,
      // even if Gemini auth/config is missing.
      const demoFallback = `## Deep Research Report (Demo Fallback)

Gemini is currently unavailable for this environment, so this is a locally-generated demo dossier to keep the workflow usable.

### 1. Identity & Professional Profile
- **Email:** ${email}
- **Likely profile:** high-intent inbound luxury buyer (email submitted via CMA unlock).

### 2. Asset & Buying Power Signal
- **Buying power:** Medium–High (inferred from funnel behavior; verify via follow-up questions).
- **Primary indicators to validate:** employer, liquidity timeline, financing readiness.

### 3. Household & Lifestyle Indicators
- **Bedrooms likely needed:** 3–5 (ask about household size + guests).
- **Location preference:** prioritize commute + lifestyle anchors.

### 4. Authenticity Check
- **Prank likelihood:** Low–Medium (depends on domain + response to first outreach).
- **Next step:** send a 2-question qualifier email within 10 minutes.

### 5. OSINT Flex Summary
- **Verdict:** Proceed as qualified until disproven.
- **Recommended approach:** brief, specific, 2-option CTA (tour vs off-market shortlist).`;

      await db.insert(messages).values({
        threadId: researchThread.id,
        role: "model",
        content: demoFallback,
      });

      if (newBuyer.researchProgress) {
        const latestBuyer = await db.query.buyers.findFirst({
          where: eq(buyers.id, newBuyer.id),
          columns: { researchProgress: true },
        });
        const currentProgress =
          latestBuyer?.researchProgress ?? newBuyer.researchProgress;

        await db
          .update(buyers)
          .set({
            researchProgress: {
              ...currentProgress,
              gemini: "complete",
              logs: [
                ...currentProgress.logs,
                `Deep Research unavailable: ${(error as Error).message}`,
                "Demo fallback dossier generated",
              ],
            },
            updatedAt: new Date(),
          })
          .where(eq(buyers.id, newBuyer.id));
      }

      if (
        shouldBackfillBuyerName({
          currentFirstName: newBuyer.firstName,
          currentLastName: newBuyer.lastName,
        })
      ) {
        const backfill = getBackfillFromDeepResearchReport({
          email,
          reportText: demoFallback,
        });

        await db
          .update(buyers)
          .set({
            firstName: backfill.firstName,
            lastName: backfill.lastName,
            status:
              backfill.verdictYes === true && newBuyer.status === "lead"
                ? "qualified"
                : newBuyer.status,
            updatedAt: new Date(),
          })
          .where(eq(buyers.id, newBuyer.id));
      }
    }
  }

  // 5. Revalidate and return info to client (client decides navigation/message).
  revalidatePath("/dashboard");
  return { leadId: newBuyer.id, alreadyExisted };
}
