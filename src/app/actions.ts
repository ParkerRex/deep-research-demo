"use server";

import { GoogleGenAI, type Schema, Type } from "@google/genai";
import type { Buyer } from "@/types";

const genAI = new GoogleGenAI({ apiKey: process.env.API_KEY || "" });

const buyerSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    firstName: { type: Type.STRING },
    lastName: { type: Type.STRING },
    intent: {
      type: Type.STRING,
      enum: ["buy", "sell", "invest"],
      description: "Infer based on if they own property or their social posts",
    },
    marriageStatus: { type: Type.BOOLEAN },
    spouseName: { type: Type.STRING },
    placeOfWork: { type: Type.STRING },
    jobTitle: { type: Type.STRING },
    currentProperties: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          address: { type: Type.STRING },
          estimatedValue: { type: Type.STRING },
          type: { type: Type.STRING },
        },
      },
    },
    kids: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          relation: { type: Type.STRING, enum: ["child"] },
          age: { type: Type.NUMBER },
          notes: { type: Type.STRING },
        },
      },
    },
    social: {
      type: Type.OBJECT,
      properties: {
        handle: { type: Type.STRING },
        recentLocation: { type: Type.STRING },
        posts: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              platform: { type: Type.STRING },
              content: { type: Type.STRING },
              date: { type: Type.STRING },
              sentiment: {
                type: Type.STRING,
                enum: ["positive", "neutral", "negative"],
              },
            },
          },
        },
      },
    },
    assets: {
      type: Type.OBJECT,
      properties: {
        estimatedNetWorth: { type: Type.STRING },
        buyingPower: { type: Type.STRING, enum: ["High", "Medium", "Low"] },
        vehicles: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
    },
    strategy: {
      type: Type.OBJECT,
      properties: {
        compliment: {
          type: Type.STRING,
          description:
            "A specific compliment based on their online presence or achievements",
        },
        commonGround: {
          type: Type.STRING,
          description: "A topic to bond over",
        },
        suggestedApproach: { type: Type.STRING },
      },
    },
  },
  required: [
    "firstName",
    "lastName",
    "placeOfWork",
    "assets",
    "strategy",
    "intent",
  ],
};

export async function generateDossier(email: string): Promise<Partial<Buyer>> {
  const model = "gemini-2.5-flash";
  const prompt = `
    You are a luxury real estate research assistant.
    Perform a Gemini Deep Research-style simulation for the email: ${email}.

    Since this is a demo, please HALLUCINATE a realistic, detailed, and coherent persona.
    Assume they are a tech worker, executive, or business owner looking for luxury property.

    Generate realistic details for:
    - Job and Company
    - Family status (Spouse, kids with ages for bedroom logic)
    - Current property (likely owning a condo or smaller home)
    - Social media footprint (invent 2-3 recent posts that indicate lifestyle or moving intent)
    - Wealth signals (cars, net worth)
    - The "2 C's": A compliment (flattery) and Common Ground (connection).
    - Intent: Are they looking to buy, sell, or invest?
  `;

  const result = await genAI.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: buyerSchema,
      temperature: 0.8,
    },
  });

  return JSON.parse(result.text || "{}");
}

export async function generateCMA(lead: Buyer): Promise<string> {
  const model = "gemini-2.5-flash";
  const prompt = `
    You are a luxury real estate analyst. Generate a concise, high-level Executive Summary for a Comparative Market Analysis (CMA).

    Subject Profile:
    - Client: ${lead.firstName} ${lead.lastName}
    - Interest: ${lead.intent}
    - Location Interest: ${lead.social.recentLocation || "Los Angeles, CA"}

    Output strictly 3 short, punchy paragraphs:
    1. Market Velocity: Is it a buyer's or seller's market in this area?
    2. Valuation Bracket: What is the estimated price range for their target asset?
    3. Strategic Recommendation: One specific tactic for this client (e.g. "Move fast on off-market listings").

    Do not use markdown formatting like bolding. Keep it professional and direct.
  `;

  const result = await genAI.models.generateContent({
    model,
    contents: prompt,
  });

  return result.text || "Market Analysis complete. Trends are favorable.";
}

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

  const result = await genAI.models.generateContent({
    model,
    contents,
    config: {
      systemInstruction,
    },
  });

  return result.text || "I couldn't generate a response.";
}
