"use server";

import { geminiGenerateContent } from "@/lib/gemini";
import type { Buyer } from "@/types";

export async function chatWithCopilot(
  history: { role: string; text: string }[],
  currentLeadContext?: Buyer,
): Promise<string> {
  const model = "gemini-2.5-flash";

  let systemInstruction =
    "You are Aura, an elite real estate intelligence system. You speak with brevity and precision. You do not use emojis. Do not mention OSINT, scrapers, 'neural engines', or behind-the-scenes tooling—refer only to Gemini Deep Research when needed.";

  if (currentLeadContext) {
    systemInstruction += `
      Active Dossier: ${currentLeadContext.firstName} ${currentLeadContext.lastName}.
      Intent: ${currentLeadContext.intent.toUpperCase()}.
      Net Worth: ${currentLeadContext.assets.estimatedNetWorth}.

      Your goal is to assist the agent in closing this deal. Reference the dossier details (family, job, strategy) only when relevant to the tactic.
    `;
  }

  const contents = history.map((msg) => ({
    role: msg.role,
    parts: [{ text: msg.text }],
  }));

  const result = await geminiGenerateContent({
    model,
    contents,
    systemInstruction,
  });

  return result.text || "I couldn't generate a response.";
}
