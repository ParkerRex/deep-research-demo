import type { Schema } from "@google/genai";
import { Type } from "@google/genai";
import type { Buyer } from "@/types";

export const ENRICHMENT_MODEL = "gemini-2.5-flash";

export const ENRICHMENT_LIMITS = {
  dossierCharacters: 48_000,
  modelResponseCharacters: 60_000,
  proposedChanges: 64,
  citations: 64,
  citationUrlCharacters: 2_048,
  stringCharacters: 2_000,
  collectionItems: 20,
  pathCharacters: 96,
  providerTimeoutMs: 30_000,
} as const;

const FORBIDDEN_PATH_SEGMENTS = new Set([
  "__proto__",
  "prototype",
  "constructor",
]);

const SCALAR_PATHS = new Set([
  "firstName",
  "lastName",
  "intent",
  "marriageStatus",
  "spouseName",
  "placeOfWork",
  "jobTitle",
  "assets.estimatedNetWorth",
  "assets.buyingPower",
  "strategy.compliment",
  "strategy.commonGround",
  "strategy.suggestedApproach",
  "socialInfo.handle",
  "socialInfo.recentLocation",
]);

export const IDENTITY_OR_QUALIFICATION_PATHS = new Set([
  "firstName",
  "lastName",
  "intent",
  "assets.buyingPower",
]);

type PathToken = string | number;

export type ValidatedEnrichmentSelection = {
  extracted: Record<string, unknown>;
  selectedPaths: string[];
  requiresIdentityConfirmation: boolean;
};

export type EnrichmentCitation = {
  citeNumber: number;
  title?: string;
  url?: string;
  snippet?: string;
  verified?: false;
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

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function boundedString(value: unknown, allowEmpty = true) {
  if (typeof value !== "string") return null;
  if (!allowEmpty && value.trim().length === 0) return null;
  if (value.includes("\0")) return null;
  if (value.length > ENRICHMENT_LIMITS.stringCharacters) return null;
  return value;
}

function boundedIndex(raw: string) {
  if (!/^\d+$/.test(raw)) return null;
  const index = Number(raw);
  if (!Number.isSafeInteger(index)) return null;
  if (index < 0 || index >= ENRICHMENT_LIMITS.collectionItems) return null;
  return index;
}

export function parseWritableEnrichmentPath(path: string): PathToken[] | null {
  if (!path || path.length > ENRICHMENT_LIMITS.pathCharacters) return null;
  const segments = path.split(/[.[\]]/).filter(Boolean);
  if (segments.some((segment) => FORBIDDEN_PATH_SEGMENTS.has(segment))) {
    return null;
  }
  if (SCALAR_PATHS.has(path)) return path.split(".");
  if (path === "assets.vehicles") return ["assets", "vehicles"];
  if (path === "kids") return ["kids"];
  if (path === "currentProperties") return ["currentProperties"];

  const vehicleMatch = path.match(/^assets\.vehicles\[(\d+)]$/);
  if (vehicleMatch) {
    const index = boundedIndex(vehicleMatch[1] ?? "");
    return index === null ? null : ["assets", "vehicles", index];
  }

  return null;
}

function hasOnlyKeys(record: Record<string, unknown>, allowed: Set<string>) {
  return Object.keys(record).every(
    (key) => allowed.has(key) && !FORBIDDEN_PATH_SEGMENTS.has(key),
  );
}

function validateCollectionValue(path: string, value: unknown) {
  if (!Array.isArray(value)) return null;
  if (value.length > ENRICHMENT_LIMITS.collectionItems) return null;

  if (path === "assets.vehicles") {
    const vehicles = value.map((item) => boundedString(item, false));
    return vehicles.every((item) => item !== null) ? vehicles : null;
  }

  if (path === "kids") {
    const kids = value.map((item) => {
      const record = asRecord(item);
      if (!record || !hasOnlyKeys(record, new Set(["name", "age", "notes"]))) {
        return null;
      }
      const name =
        record.name === undefined ? undefined : boundedString(record.name);
      const notes =
        record.notes === undefined ? undefined : boundedString(record.notes);
      const age = record.age;
      if (name === null || notes === null) return null;
      if (
        age !== undefined &&
        (typeof age !== "number" ||
          !Number.isFinite(age) ||
          !Number.isInteger(age) ||
          age < 0 ||
          age > 130)
      ) {
        return null;
      }
      return { name, age, notes };
    });
    return kids.every((item) => item !== null) ? kids : null;
  }

  if (path === "currentProperties") {
    const properties = value.map((item) => {
      const record = asRecord(item);
      if (
        !record ||
        !hasOnlyKeys(record, new Set(["address", "estimatedValue", "type"]))
      ) {
        return null;
      }
      const address = boundedString(record.address, false);
      const estimatedValue =
        record.estimatedValue === undefined
          ? undefined
          : boundedString(record.estimatedValue);
      const type =
        record.type === undefined ? undefined : boundedString(record.type);
      if (address === null || estimatedValue === null || type === null) {
        return null;
      }
      return { address, estimatedValue, type };
    });
    return properties.every((item) => item !== null) ? properties : null;
  }

  return null;
}

function validateEnrichmentValue(path: string, value: unknown) {
  if (
    path === "assets.vehicles" ||
    path === "kids" ||
    path === "currentProperties"
  ) {
    return validateCollectionValue(path, value);
  }
  if (path === "marriageStatus") {
    return typeof value === "boolean" ? value : null;
  }
  if (path === "intent") {
    return value === "buy" || value === "sell" || value === "invest"
      ? value
      : null;
  }
  if (path === "assets.buyingPower") {
    return value === "High" || value === "Medium" || value === "Low"
      ? value
      : null;
  }
  if (/\.age$/.test(path)) {
    return typeof value === "number" &&
      Number.isFinite(value) &&
      Number.isInteger(value) &&
      value >= 0 &&
      value <= 130
      ? value
      : null;
  }
  return boundedString(value);
}

function setValidatedValue(
  root: Record<string, unknown>,
  tokens: PathToken[],
  value: unknown,
) {
  let current: Record<string, unknown> | unknown[] = root;
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    const last = index === tokens.length - 1;
    const next = tokens[index + 1];

    if (typeof token === "number") {
      if (!Array.isArray(current)) throw new Error("Invalid enrichment path");
      if (last) {
        current[token] = value;
        return;
      }
      if (current[token] === undefined) {
        current[token] = typeof next === "number" ? [] : {};
      }
      const child = current[token];
      if (!child || typeof child !== "object") {
        throw new Error("Invalid enrichment path");
      }
      current = child as Record<string, unknown> | unknown[];
      continue;
    }

    if (last) {
      if (Array.isArray(current)) throw new Error("Invalid enrichment path");
      current[token] = value;
      return;
    }
    if (Array.isArray(current)) throw new Error("Invalid enrichment path");
    if (current[token] === undefined) {
      current[token] = typeof next === "number" ? [] : {};
    }
    const child = current[token];
    if (!child || typeof child !== "object") {
      throw new Error("Invalid enrichment path");
    }
    current = child as Record<string, unknown> | unknown[];
  }
}

export function validateAndSelectEnrichmentChanges(args: {
  proposedChanges: EnrichmentProposedChange[];
  selectedPaths: string[];
  confirmedIdentityPaths: string[];
}): ValidatedEnrichmentSelection {
  if (
    args.proposedChanges.length > ENRICHMENT_LIMITS.proposedChanges ||
    args.selectedPaths.length === 0 ||
    args.selectedPaths.length > ENRICHMENT_LIMITS.proposedChanges
  ) {
    throw new Error("Invalid enrichment selection");
  }

  const proposals = new Map<string, EnrichmentProposedChange>();
  for (const proposal of args.proposedChanges) {
    if (
      proposals.has(proposal.path) ||
      !parseWritableEnrichmentPath(proposal.path)
    ) {
      throw new Error("Invalid enrichment proposal");
    }
    proposals.set(proposal.path, proposal);
  }

  const selectedPaths = [...new Set(args.selectedPaths)];
  const confirmedIdentityPaths = [...new Set(args.confirmedIdentityPaths)];
  const requiredConfirmations = selectedPaths.filter((path) =>
    IDENTITY_OR_QUALIFICATION_PATHS.has(path),
  );
  if (
    selectedPaths.length !== args.selectedPaths.length ||
    confirmedIdentityPaths.length !== args.confirmedIdentityPaths.length ||
    confirmedIdentityPaths.length !== requiredConfirmations.length ||
    confirmedIdentityPaths.some((path) => !requiredConfirmations.includes(path))
  ) {
    throw new Error("Invalid enrichment selection");
  }

  const extracted: Record<string, unknown> = {};
  for (const path of selectedPaths) {
    const proposal = proposals.get(path);
    const tokens = parseWritableEnrichmentPath(path);
    if (!proposal || !tokens) throw new Error("Invalid enrichment selection");

    let parsed: unknown;
    try {
      parsed = JSON.parse(proposal.newValue) as unknown;
    } catch {
      throw new Error("Invalid enrichment proposal");
    }
    const value = validateEnrichmentValue(path, parsed);
    if (value === null) throw new Error("Invalid enrichment proposal");
    setValidatedValue(extracted, tokens, value);
  }

  return {
    extracted,
    selectedPaths,
    requiresIdentityConfirmation: selectedPaths.some((path) =>
      IDENTITY_OR_QUALIFICATION_PATHS.has(path),
    ),
  };
}

export function sanitizeEnrichmentProposedChanges(
  value: unknown,
): EnrichmentProposedChange[] {
  if (
    !Array.isArray(value) ||
    value.length > ENRICHMENT_LIMITS.proposedChanges
  ) {
    throw new Error("Invalid enrichment proposal");
  }

  const paths = new Set<string>();
  return value.map((item) => {
    const record = asRecord(item);
    const path = record?.path;
    const oldValue = record?.oldValue;
    const newValue = record?.newValue;
    const confidence = record?.confidence;
    if (
      !record ||
      typeof path !== "string" ||
      !parseWritableEnrichmentPath(path) ||
      paths.has(path) ||
      typeof oldValue !== "string" ||
      oldValue.length > ENRICHMENT_LIMITS.stringCharacters ||
      typeof newValue !== "string" ||
      newValue.length > ENRICHMENT_LIMITS.stringCharacters ||
      typeof confidence !== "number" ||
      !Number.isFinite(confidence) ||
      confidence < 0 ||
      confidence > 1
    ) {
      throw new Error("Invalid enrichment proposal");
    }
    paths.add(path);

    const evidenceCites = record.evidenceCites;
    if (
      !Array.isArray(evidenceCites) ||
      evidenceCites.length > ENRICHMENT_LIMITS.citations ||
      !evidenceCites.every(
        (cite) =>
          typeof cite === "number" &&
          Number.isSafeInteger(cite) &&
          cite >= 1 &&
          cite <= ENRICHMENT_LIMITS.citations,
      )
    ) {
      throw new Error("Invalid enrichment proposal");
    }

    const proposal = {
      path,
      oldValue,
      newValue,
      confidence,
      evidenceCites,
    };
    validateAndSelectEnrichmentChanges({
      proposedChanges: [proposal],
      selectedPaths: [path],
      confirmedIdentityPaths: IDENTITY_OR_QUALIFICATION_PATHS.has(path)
        ? [path]
        : [],
    });
    return proposal;
  });
}

export function sanitizeEnrichmentCitation(
  value: unknown,
): EnrichmentCitation | null {
  const record = asRecord(value);
  if (!record) return null;
  const citeNumber = record.citeNumber;
  if (
    typeof citeNumber !== "number" ||
    !Number.isSafeInteger(citeNumber) ||
    citeNumber < 1 ||
    citeNumber > ENRICHMENT_LIMITS.citations
  ) {
    return null;
  }

  const title = boundedString(record.title);
  const snippet = boundedString(record.snippet);
  if (record.title !== undefined && title === null) return null;
  if (record.snippet !== undefined && snippet === null) return null;

  let url: string | undefined;
  if (typeof record.url === "string") {
    if (record.url.length > ENRICHMENT_LIMITS.citationUrlCharacters)
      return null;
    try {
      const parsed = new URL(record.url);
      if (
        (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
        parsed.username ||
        parsed.password
      ) {
        return null;
      }
      url = parsed.toString();
    } catch {
      return null;
    }
  }

  return {
    citeNumber,
    title: title ?? undefined,
    url,
    snippet: snippet ?? undefined,
    verified: false,
  };
}
