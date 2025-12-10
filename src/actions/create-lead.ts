"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { buyers, messages, threads, timelineEvents } from "@/db/schema";
import { GEMINI_MODEL, genAI } from "@/lib/gemini";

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

export async function createLead(formData: FormData) {
  const email = formData.get("email") as string;
  const listingId = formData.get("listingId") as string;

  if (!email) {
    throw new Error("Email is required");
  }

  // 1. Create the Buyer record in DB
  const [newBuyer] = await db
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

  // 2. Create the "Deep Research" Thread
  const [researchThread] = await db
    .insert(threads)
    .values({
      buyerId: newBuyer.id,
      title: "Deep Research Dossier",
      type: "chat", // Using 'chat' so it appears in the chat window as requested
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

  // 3. Initiate Gemini Research (Ideally this would be a background job, but for demo we await or fire-and-forget)
  // We'll await it to ensure data is there when dashboard loads, assuming < 10s latency.
  try {
    const filledPrompt = DEEP_RESEARCH_PROMPT.replace("{{EMAIL}}", email);

    const result = await genAI.models.generateContent({
      model: GEMINI_MODEL,
      contents: filledPrompt,
    });

    const responseText = result.text || "Analysis failed to generate content.";

    // 4. Save the Result as a Message
    await db.insert(messages).values({
      threadId: researchThread.id,
      role: "model",
      content: responseText,
    });

    // Optional: Parse basic info from text to update Buyer name/status??
    // For now, we leave the Buyer fields as placeholder.

    // Update progress
    // await db.update(buyers).set({ ... }).where(...)
  } catch (error) {
    console.error("Deep Research Error:", error);
    await db.insert(messages).values({
      threadId: researchThread.id,
      role: "system",
      content:
        "Error running Deep Research workflow: " + (error as Error).message,
    });
  }

  // 5. Revalidate and Redirect
  revalidatePath("/dashboard");
  redirect(`/dashboard?leadId=${newBuyer.id}`);
}
