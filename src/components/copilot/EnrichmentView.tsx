"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  applyEnrichmentDraftSelection,
  discardEnrichmentDraft,
} from "@/actions/enrichment";
import { IDENTITY_OR_QUALIFICATION_PATHS } from "@/lib/enrichment";
import type { Buyer, Thread } from "@/types";

type Decision =
  | { kind: "pending" }
  | { kind: "confirming" }
  | { kind: "accepted" }
  | { kind: "denied" };

function safeParseJsonString(raw: string) {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
}

function displayValue(raw: string) {
  const parsed = safeParseJsonString(raw);
  if (typeof parsed === "string") return parsed;
  if (parsed === null) return "—";
  if (typeof parsed === "number" || typeof parsed === "boolean")
    return String(parsed);
  try {
    return JSON.stringify(parsed, null, 2);
  } catch {
    return raw;
  }
}

function formatConfidence(value: number) {
  if (!Number.isFinite(value)) return "—";
  return `${Math.round(value * 100)}%`;
}

function firstPathPart(path: string) {
  const raw = path.split(".")[0] ?? path;
  return raw.split("[")[0] ?? raw;
}

function humanLabel(path: string) {
  const top = firstPathPart(path);
  if (top === "firstName" || top === "lastName")
    return "Customer contact · Name";
  if (top === "placeOfWork" || top === "jobTitle")
    return "Customer contact · Work";
  if (top === "marriageStatus" || top === "spouseName")
    return "Household · Relationship";
  if (top === "kids") return "Household · Children";
  if (top === "currentProperties") return "Owned properties";
  if (top === "assets") return "Financial snapshot";
  if (top === "strategy") return "Conversation strategy";
  if (top === "socialInfo") return "Online profile";
  if (top === "intent") return "Goal · Buying / selling";
  return "Profile update";
}

function humanField(path: string) {
  // Keep this intentionally “agent friendly” and non-technical.
  if (path === "firstName") return "First name";
  if (path === "lastName") return "Last name";
  if (path === "intent") return "Customer goal";
  if (path === "placeOfWork") return "Workplace";
  if (path === "jobTitle") return "Job title";
  if (path === "marriageStatus") return "Married?";
  if (path === "spouseName") return "Spouse name";
  if (path === "assets.estimatedNetWorth") return "Estimated net worth";
  if (path === "assets.buyingPower") return "Buying power";
  if (path === "assets.vehicles") return "Vehicles";
  if (path === "socialInfo.handle") return "Social handle";
  if (path === "socialInfo.recentLocation") return "Recent location";
  if (path === "strategy.compliment") return "Compliment to use";
  if (path === "strategy.commonGround") return "Common ground";
  if (path === "strategy.suggestedApproach") return "Suggested approach";
  if (path.startsWith("kids")) return "Children";
  if (path.startsWith("currentProperties")) return "Owned properties";
  return "Suggested change";
}

function safeCitationUrl(raw: string | undefined) {
  if (!raw || raw.length > 2_048) return null;
  try {
    const parsed = new URL(raw);
    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
      parsed.username ||
      parsed.password
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function EnrichmentView(props: {
  lead: Buyer;
  thread: Thread;
  onAppendMessage: (msg: { role: "system" | "model"; text: string }) => void;
}) {
  const router = useRouter();
  const leadId = props.lead.id;
  const draft = props.lead.enrichmentDraft;
  const enrichmentStatus = props.lead.enrichmentStatus ?? "idle";

  const [error, setError] = useState<string | null>(null);
  const [isApplying, setIsApplying] = useState(false);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});

  const startedLeadRef = useRef<string | null>(null);
  const shouldStartEnrichment =
    (enrichmentStatus === "idle" || enrichmentStatus === "error") && !draft;

  useEffect(() => {
    if (!shouldStartEnrichment || startedLeadRef.current === leadId) return;
    startedLeadRef.current = leadId;
    setError(null);
    let cancelled = false;
    const start = async () => {
      try {
        const response = await fetch("/api/enrichment/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ leadId, requestId: crypto.randomUUID() }),
        });
        if (!response.ok) throw new Error("Enrichment unavailable");
        if (!cancelled) {
          props.onAppendMessage({
            role: "system",
            text: "Profile updates are ready for review.",
          });
          router.refresh();
        }
      } catch {
        if (!cancelled) {
          setError("Enrichment is unavailable. Please try again later.");
        }
      }
    };
    void start();
    return () => {
      cancelled = true;
    };
  }, [shouldStartEnrichment, leadId, props.onAppendMessage, router]);

  const proposed = draft?.proposedChanges ?? [];
  const citationMap = draft?.citationMap ?? {};

  const selectedPaths = useMemo(() => {
    return proposed
      .filter((change) => decisions[change.path]?.kind === "accepted")
      .map((change) => change.path);
  }, [decisions, proposed]);
  const confirmedIdentityPaths = useMemo(
    () =>
      selectedPaths.filter((path) => IDENTITY_OR_QUALIFICATION_PATHS.has(path)),
    [selectedPaths],
  );

  const accept = (path: string) => {
    setDecisions((current) => {
      const existing = current[path]?.kind ?? "pending";
      const kind =
        IDENTITY_OR_QUALIFICATION_PATHS.has(path) && existing !== "confirming"
          ? "confirming"
          : "accepted";
      return { ...current, [path]: { kind } };
    });
  };
  const deny = (path: string) => {
    setDecisions((d) => ({ ...d, [path]: { kind: "denied" } }));
  };
  return (
    <div className="space-y-4">
      <div className="text-xs text-neutral-500 leading-relaxed">
        I’m going to suggest profile updates from the dossier. You can accept or
        deny each server-stored suggestion before applying it.
      </div>

      {error ? (
        <div className="text-xs text-red-300 border border-red-900/50 bg-red-950/20 p-3 rounded-sm">
          {error}
        </div>
      ) : null}

      {!draft ? (
        <div className="text-xs text-neutral-500">
          {enrichmentStatus === "running"
            ? "Working on updates…"
            : "Starting profile updates…"}
        </div>
      ) : null}

      {draft ? (
        <div className="space-y-3">
          {proposed.length === 0 ? (
            <div className="text-xs text-neutral-500">
              No updates suggested.
            </div>
          ) : (
            proposed.map((c, idx) => {
              const decision = decisions[c.path] ?? {
                kind: "pending" as const,
              };
              const isSensitive = IDENTITY_OR_QUALIFICATION_PATHS.has(c.path);

              return (
                <div
                  key={`${c.path}-${idx}`}
                  data-testid="enrichment-suggestion"
                  data-path={c.path}
                  className="border border-neutral-800 bg-neutral-950/40 p-4 rounded-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-[10px] uppercase tracking-widest text-neutral-600">
                        {humanLabel(c.path)}
                      </div>
                      <div className="text-xs text-neutral-200">
                        {humanField(c.path)}
                      </div>
                    </div>
                    <div className="text-[10px] text-neutral-600 font-mono">
                      confidence {formatConfidence(c.confidence)}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    <div className="text-[11px] text-neutral-500 whitespace-pre-wrap">
                      <span className="text-neutral-600">Current:</span>{" "}
                      {displayValue(c.oldValue)}
                    </div>
                    <div className="text-[11px] text-neutral-200 whitespace-pre-wrap">
                      <span className="text-neutral-600">Suggested:</span>{" "}
                      {displayValue(c.newValue)}
                    </div>
                  </div>

                  {isSensitive ? (
                    <div className="text-[11px] border border-amber-900/50 bg-amber-950/20 p-2 text-amber-200">
                      Identity or qualification change. Review the evidence and
                      confirm twice before applying.
                    </div>
                  ) : null}

                  {c.evidenceCites.length > 0 ? (
                    <div className="text-[11px] text-neutral-500">
                      Sources:{" "}
                      {c.evidenceCites.map((n, i) => {
                        const href = safeCitationUrl(
                          citationMap[String(n)]?.url,
                        );
                        const title =
                          citationMap[String(n)]?.title ?? `Source ${n}`;
                        return (
                          <span key={n}>
                            {href ? (
                              <a
                                href={href}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="underline underline-offset-2 hover:text-white"
                              >
                                [{n}] {title} (unverified)
                              </a>
                            ) : (
                              <span className="font-mono">
                                [{n}] Unverified source
                              </span>
                            )}
                            {i < c.evidenceCites.length - 1 ? ", " : ""}
                          </span>
                        );
                      })}
                    </div>
                  ) : null}

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => accept(c.path)}
                      data-testid={`enrichment-accept:${c.path}`}
                      className={`px-3 py-1.5 text-[11px] rounded-sm border transition-colors ${
                        decision.kind === "accepted"
                          ? "border-white text-black bg-white"
                          : "border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600"
                      }`}
                    >
                      {decision.kind === "confirming" ? "Confirm" : "Accept"}
                    </button>
                    <button
                      type="button"
                      onClick={() => deny(c.path)}
                      data-testid={`enrichment-deny:${c.path}`}
                      className={`px-3 py-1.5 text-[11px] rounded-sm border transition-colors ${
                        decision.kind === "denied"
                          ? "border-neutral-600 text-neutral-200 bg-neutral-900"
                          : "border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600"
                      }`}
                    >
                      Deny
                    </button>
                    <div className="ml-auto text-[10px] text-neutral-600 uppercase tracking-widest">
                      {decision.kind === "pending"
                        ? "not decided"
                        : decision.kind}
                    </div>
                  </div>
                </div>
              );
            })
          )}

          <div className="flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={!draft || isApplying}
              data-testid="enrichment-discard-all"
              onClick={async () => {
                if (!draft) return;
                setIsApplying(true);
                setError(null);
                try {
                  const result = await discardEnrichmentDraft(
                    leadId,
                    draft.draftId,
                  );
                  if (!result.ok) {
                    setError(
                      "Enrichment is unavailable. Please try again later.",
                    );
                    return;
                  }
                  props.onAppendMessage({
                    role: "system",
                    text: "Discarded the suggested profile updates.",
                  });
                  router.refresh();
                } catch {
                  setError(
                    "Enrichment is unavailable. Please try again later.",
                  );
                } finally {
                  setIsApplying(false);
                }
              }}
              className="px-3 py-1.5 text-[11px] border border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors rounded-sm disabled:opacity-50"
            >
              Discard all
            </button>

            <button
              type="button"
              disabled={!draft || isApplying || selectedPaths.length === 0}
              data-testid="enrichment-apply-selected"
              onClick={async () => {
                if (!draft) return;
                if (selectedPaths.length === 0) return;
                setIsApplying(true);
                setError(null);
                try {
                  const result = await applyEnrichmentDraftSelection(
                    leadId,
                    draft.draftId,
                    selectedPaths,
                    confirmedIdentityPaths,
                  );
                  if (!result.ok) {
                    setError(
                      "Enrichment is unavailable. Please try again later.",
                    );
                    return;
                  }
                  props.onAppendMessage({
                    role: "system",
                    text: `Applied ${selectedPaths.length} profile update${selectedPaths.length === 1 ? "" : "s"}.`,
                  });
                  router.refresh();
                } catch {
                  setError(
                    "Enrichment is unavailable. Please try again later.",
                  );
                } finally {
                  setIsApplying(false);
                }
              }}
              className="px-3 py-1.5 text-[11px] bg-white text-black hover:bg-neutral-200 transition-colors rounded-sm disabled:opacity-50"
            >
              Apply selected updates
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
