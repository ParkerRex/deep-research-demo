"use server";

import type { Schema } from "@google/genai";
import { Type } from "@google/genai";
import { GEMINI_MODEL, geminiGenerateContent } from "@/lib/gemini";
import { requireActor } from "@/lib/security/auth";
import { requireBuyerAccess } from "@/lib/security/authorization";
import {
  assertBoundedJson,
  assertBoundedText,
  beginOperation,
  completeOperation,
  createOperationKey,
  failOperation,
  type OperationHandle,
  publicOperationError,
  recordOperationFailure,
} from "@/lib/security/operations";
import type { Buyer } from "@/types";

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

export async function generateDossier(
  buyerId: string,
): Promise<Partial<Buyer>> {
  let operation: OperationHandle | undefined;
  try {
    const actor = await requireActor();
    assertBoundedText(buyerId, 64);
    const buyer = await requireBuyerAccess({
      actor,
      buyerId,
      permission: "run_ai",
    });
    assertBoundedText(buyer.email, 254);
    operation = await beginOperation({
      actor,
      operation: "dossier",
      buyerId: buyer.id,
      idempotencyKey: createOperationKey([
        "dossier",
        actor.workspaceId,
        actor.userId,
        buyer.id,
        buyer.updatedAt.toISOString(),
      ]),
      reserveUnits: 6,
    });
    if (operation.replayed) {
      assertBoundedJson(operation.result, 65_536);
      if (
        !operation.result ||
        typeof operation.result !== "object" ||
        Array.isArray(operation.result)
      ) {
        throw publicOperationError();
      }
      return operation.result as Partial<Buyer>;
    }

    const prompt = `
    You are a luxury real estate research assistant.
    Perform a Gemini Deep Research-style simulation for the email: ${buyer.email}.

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

    const result = await geminiGenerateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: buyerSchema,
        temperature: 0.8,
      },
    });

    const dossier = JSON.parse(result.text || "{}") as unknown;
    assertBoundedJson(dossier, 65_536);
    if (!dossier || typeof dossier !== "object" || Array.isArray(dossier)) {
      throw publicOperationError();
    }
    await completeOperation(operation, dossier);
    return dossier as Partial<Buyer>;
  } catch (error) {
    if (operation && !operation.replayed) {
      await failOperation(operation, error);
    }
    recordOperationFailure("dossier", error);
    throw publicOperationError();
  }
}

export async function generateCMA(lead: Buyer): Promise<string> {
  let operation: OperationHandle | undefined;
  try {
    const actor = await requireActor();
    assertBoundedJson(lead, 65_536);
    const buyer = await requireBuyerAccess({
      actor,
      buyerId: lead.id,
      permission: "run_ai",
    });
    operation = await beginOperation({
      actor,
      operation: "cma",
      buyerId: lead.id,
      idempotencyKey: createOperationKey([
        "cma",
        actor.workspaceId,
        actor.userId,
        lead.id,
        buyer.updatedAt.toISOString(),
      ]),
      reserveUnits: 4,
    });
    if (operation.replayed) {
      assertBoundedText(operation.result, 65_536);
      return operation.result;
    }

    const prompt = `
    You are a luxury real estate analyst. Generate a concise, high-level Executive Summary for a Comparative Market Analysis (CMA).

    Subject Profile:
    - Client: ${buyer.firstName} ${buyer.lastName}
    - Interest: ${buyer.intent}
    - Location Interest: ${buyer.socialInfo?.recentLocation || "Los Angeles, CA"}

    Output strictly 3 short, punchy paragraphs:
    1. Market Velocity: Is it a buyer's or seller's market in this area?
    2. Valuation Bracket: What is the estimated price range for their target asset?
    3. Strategic Recommendation: One specific tactic for this client (e.g. "Move fast on off-market listings").

    Do not use markdown formatting like bolding. Keep it professional and direct.
    `;

    const result = await geminiGenerateContent({
      model: GEMINI_MODEL,
      contents: prompt,
    });

    const response =
      result.text || "Market Analysis complete. Trends are favorable.";
    assertBoundedText(response, 65_536);
    await completeOperation(operation, response);
    return response;
  } catch (error) {
    if (operation && !operation.replayed) {
      await failOperation(operation, error);
    }
    recordOperationFailure("cma", error);
    throw publicOperationError();
  }
}
