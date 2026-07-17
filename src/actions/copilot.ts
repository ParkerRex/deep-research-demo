"use server";

import { geminiGenerateContent } from "@/lib/gemini";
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

export async function chatWithCopilot(
  history: { role: string; text: string }[],
  currentLeadContext?: Buyer,
): Promise<string> {
  let operation: OperationHandle | undefined;
  try {
    const actor = await requireActor();
    if (!currentLeadContext || history.length < 1 || history.length > 40) {
      throw publicOperationError();
    }
    const buyer = await requireBuyerAccess({
      actor,
      buyerId: currentLeadContext.id,
      permission: "run_ai",
    });
    for (const message of history) {
      if (!["user", "model", "system"].includes(message.role)) {
        throw publicOperationError();
      }
      assertBoundedText(message.text, 4_096);
    }
    const serializedHistory = assertBoundedJson(history, 49_152);
    operation = await beginOperation({
      actor,
      operation: "copilot",
      buyerId: currentLeadContext.id,
      idempotencyKey: createOperationKey([
        "copilot",
        actor.workspaceId,
        actor.userId,
        currentLeadContext.id,
        serializedHistory,
      ]),
      reserveUnits: 4,
    });
    if (operation.replayed) {
      assertBoundedText(operation.result, 65_536);
      return operation.result;
    }

    const model = "gemini-2.5-flash";

    let systemInstruction =
      "You are Aura, an elite real estate intelligence system. You speak with brevity and precision. You do not use emojis. Do not mention OSINT, scrapers, 'neural engines', or behind-the-scenes tooling—refer only to Gemini Deep Research when needed.";

    systemInstruction += `
      Active Dossier: ${buyer.firstName} ${buyer.lastName}.
      Intent: ${buyer.intent.toUpperCase()}.
      Net Worth: ${buyer.assets?.estimatedNetWorth ?? "Unknown"}.

      Your goal is to assist the agent in closing this deal. Reference the dossier details (family, job, strategy) only when relevant to the tactic.
    `;
    const contents = history.map((msg) => ({
      role: msg.role,
      parts: [{ text: msg.text }],
    }));

    const result = await geminiGenerateContent({
      model,
      contents,
      systemInstruction,
    });
    const response = result.text || "I couldn't generate a response.";
    assertBoundedText(response, 65_536);
    await completeOperation(operation, response);
    return response;
  } catch (error) {
    if (operation && !operation.replayed) {
      await failOperation(operation, error);
    }
    recordOperationFailure("copilot", error);
    throw publicOperationError();
  }
}
