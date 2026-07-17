import type { Schema } from "@google/genai";
import { getGeminiRequestAuthHeaders } from "@/lib/gcpAuth";
import {
  assertBoundedJson,
  assertBoundedText,
  OperationControlError,
  operationTimeoutSignal,
} from "@/lib/security/operations";

export const GEMINI_MODEL = "gemini-2.5-flash";

type GeminiPart = { text: string };
type GeminiContent = { role?: string; parts: GeminiPart[] };

type GenerateContentArgs = {
  model: string;
  contents: string | GeminiContent[];
  systemInstruction?: string;
  generationConfig?: {
    temperature?: number;
    responseMimeType?: string;
    responseSchema?: Schema;
  };
  abortSignal?: AbortSignal;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object") return null;
  if (Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function extractCandidateText(responseJson: unknown): string | null {
  const rec = asRecord(responseJson);
  const candidates = rec?.candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  const first = asRecord(candidates[0]);
  const content = asRecord(first?.content);
  const parts = content?.parts;
  if (!Array.isArray(parts) || parts.length === 0) return null;
  const part0 = asRecord(parts[0]);
  return typeof part0?.text === "string" ? (part0.text as string) : null;
}

export async function geminiGenerateContent(
  args: GenerateContentArgs,
): Promise<{
  text: string;
  raw: unknown;
}> {
  if (args.model !== GEMINI_MODEL) {
    throw new OperationControlError("invalid_input");
  }
  if (args.systemInstruction) {
    assertBoundedText(args.systemInstruction, 16_384);
  }
  assertBoundedJson(args.contents, 65_536);
  if (args.generationConfig) {
    assertBoundedJson(args.generationConfig, 32_768);
  }
  const contents: GeminiContent[] =
    typeof args.contents === "string"
      ? [{ role: "user", parts: [{ text: args.contents }] }]
      : args.contents;

  const body: Record<string, unknown> = {
    contents,
  };

  if (args.systemInstruction) {
    // Per Gemini REST examples: system_instruction as Content.
    body.system_instruction = {
      parts: [{ text: args.systemInstruction }],
    };
  }

  if (args.generationConfig) {
    body.generationConfig = args.generationConfig;
  }

  const serializedBody = assertBoundedJson(body, 98_304);

  try {
    const auth = await getGeminiRequestAuthHeaders();
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        args.model,
      )}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...auth.headers,
        },
        body: serializedBody,
        signal: operationTimeoutSignal(args.abortSignal),
      },
    );

    if (!res.ok) {
      console.error("[gemini] generateContent failed", { status: res.status });
      throw new OperationControlError("provider_failed");
    }

    const json = (await res.json()) as unknown;
    assertBoundedJson(json, 131_072);
    const text = extractCandidateText(json) ?? "";
    if (text) assertBoundedText(text, 65_536);
    return { text, raw: json };
  } catch (error) {
    if (error instanceof OperationControlError) throw error;
    console.error("[gemini] request failed", {
      code: error instanceof DOMException ? error.name : "request_failed",
    });
    throw new OperationControlError("provider_failed");
  }
}
