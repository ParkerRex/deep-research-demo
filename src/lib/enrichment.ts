import type { Schema } from "@google/genai";
import { Type } from "@google/genai";
import type { Buyer } from "@/types";

export const ENRICHMENT_MODEL = "gemini-2.5-flash";

export type EnrichmentCitation = {
  citeNumber: number;
  title?: string;
  url?: string;
  snippet?: string;
};

export type EnrichmentExtracted = {
  firstName?: string;
  lastName?: string;
  intent?: Buyer["intent"];
  marriageStatus?: boolean;
  spouseName?: string;
  placeOfWork?: string;
  jobTitle?: string;
  assets?: Buyer["assets"];
  strategy?: Buyer["strategy"];
  socialInfo?: {
    handle?: string;
    recentLocation?: string;
  };
  kids?: Array<{ name?: string; age?: number; notes?: string }>;
  currentProperties?: Array<{
    address: string;
    estimatedValue?: string;
    type?: string;
  }>;
};

export type EnrichmentProposedChange = {
  path: string;
  oldValue: string;
  newValue: string;
  confidence: number;
  evidenceCites: number[];
};

export type EnrichmentProposal = {
  extracted: EnrichmentExtracted;
  proposedChanges: EnrichmentProposedChange[];
  citations: EnrichmentCitation[];
  notes?: string;
};

export const enrichmentProposalSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    extracted: {
      type: Type.OBJECT,
      properties: {
        firstName: { type: Type.STRING },
        lastName: { type: Type.STRING },
        intent: { type: Type.STRING, enum: ["buy", "sell", "invest"] },
        marriageStatus: { type: Type.BOOLEAN },
        spouseName: { type: Type.STRING },
        placeOfWork: { type: Type.STRING },
        jobTitle: { type: Type.STRING },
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
            compliment: { type: Type.STRING },
            commonGround: { type: Type.STRING },
            suggestedApproach: { type: Type.STRING },
          },
        },
        socialInfo: {
          type: Type.OBJECT,
          properties: {
            handle: { type: Type.STRING },
            recentLocation: { type: Type.STRING },
          },
        },
        kids: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              age: { type: Type.NUMBER },
              notes: { type: Type.STRING },
            },
          },
        },
        currentProperties: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              address: { type: Type.STRING },
              estimatedValue: { type: Type.STRING },
              type: { type: Type.STRING },
            },
            required: ["address"],
          },
        },
      },
      required: [],
    },
    proposedChanges: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          path: { type: Type.STRING },
          oldValue: { type: Type.STRING },
          newValue: { type: Type.STRING },
          confidence: { type: Type.NUMBER },
          evidenceCites: { type: Type.ARRAY, items: { type: Type.NUMBER } },
        },
        required: [
          "path",
          "oldValue",
          "newValue",
          "confidence",
          "evidenceCites",
        ],
      },
    },
    citations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          citeNumber: { type: Type.NUMBER },
          title: { type: Type.STRING },
          url: { type: Type.STRING },
          snippet: { type: Type.STRING },
        },
        required: ["citeNumber"],
      },
    },
    notes: { type: Type.STRING },
  },
  required: ["extracted", "proposedChanges", "citations"],
};

export function safeJsonStringify(value: unknown) {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}
