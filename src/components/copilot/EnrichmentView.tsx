"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  applyEnrichmentDraftSelection,
  discardEnrichmentDraft,
} from "@/actions/enrichment";
import type { Buyer, Thread } from "@/types";

type Decision =
  | { kind: "pending" }
  | { kind: "accepted" }
  | { kind: "denied" }
  | { kind: "edited"; value: string };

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

  const streamRef = useRef<{
    es: EventSource;
    onProgress: (e: Event) => void;
    onFinal: (e: Event) => void;
    onError: (e: Event) => void;
  } | null>(null);

  const cleanupStream = useCallback(() => {
    const current = streamRef.current;
    if (!current) return;
    try {
      current.es.removeEventListener("progress", current.onProgress);
      current.es.removeEventListener("final_proposal", current.onFinal);
      current.es.removeEventListener("error", current.onError);
      current.es.close();
    } catch {
      // ignore
    } finally {
      streamRef.current = null;
    }
  }, []);

  const shouldConnectToStream = enrichmentStatus !== "applied" && !draft;

  useEffect(() => {
    if (!shouldConnectToStream) return;
    if (streamRef.current) return;

    setError(null);
    cleanupStream();

    const es = new EventSource(`/api/enrichment/stream?leadId=${leadId}`);

    const onProgress = (e: Event) => {
      try {
        const data = JSON.parse((e as MessageEvent).data);
        const line = typeof data?.line === "string" ? data.line : null;
        if (!line) return;
        props.onAppendMessage({ role: "system", text: line });
      } catch {
        // ignore
      }
    };

    const onFinal = () => {
      router.refresh();
      cleanupStream();
    };

    const onError = (e: Event) => {
      try {
        const data = JSON.parse((e as MessageEvent).data);
        setError(
          typeof data?.message === "string"
            ? data.message
            : "Enrichment stream disconnected.",
        );
      } catch {
        setError("Enrichment stream disconnected.");
      }
      cleanupStream();
    };

    es.addEventListener("progress", onProgress);
    es.addEventListener("final_proposal", onFinal);
    es.addEventListener("error", onError);

    streamRef.current = { es, onProgress, onFinal, onError };

    return () => cleanupStream();
  }, [
    shouldConnectToStream,
    cleanupStream,
    leadId,
    props.onAppendMessage,
    router,
  ]);

  const proposed = draft?.proposedChanges ?? [];
  const citationMap = draft?.citationMap ?? {};

  const selected = useMemo(() => {
    return proposed
      .map((c) => {
        const decision = decisions[c.path] ?? { kind: "pending" as const };
        if (decision.kind === "denied" || decision.kind === "pending")
          return null;
        const value = decision.kind === "edited" ? decision.value : c.newValue;
        return { path: c.path, value };
      })
      .filter(Boolean) as Array<{ path: string; value: string }>;
  }, [decisions, proposed]);

  const accept = (path: string) => {
    setDecisions((d) => ({ ...d, [path]: { kind: "accepted" } }));
  };
  const deny = (path: string) => {
    setDecisions((d) => ({ ...d, [path]: { kind: "denied" } }));
  };
  const beginEdit = (path: string, startingValue: string) => {
    setDecisions((d) => ({
      ...d,
      [path]: { kind: "edited", value: startingValue },
    }));
  };

  return (
    <div className="space-y-4">
      <div className="text-xs text-neutral-500 leading-relaxed">
        I’m going to suggest profile updates from the dossier. You can accept,
        deny, or tweak each one before applying.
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
              const editedValue =
                decision.kind === "edited" ? decision.value : c.newValue;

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
                      {displayValue(editedValue)}
                    </div>
                  </div>

                  {decision.kind === "edited" ? (
                    <div className="space-y-2">
                      <div className="text-[10px] uppercase tracking-widest text-neutral-600">
                        Edit suggestion
                      </div>
                      <textarea
                        value={decision.value}
                        onChange={(e) =>
                          setDecisions((d) => ({
                            ...d,
                            [c.path]: { kind: "edited", value: e.target.value },
                          }))
                        }
                        className="w-full min-h-[84px] text-xs bg-black/30 border border-neutral-800 p-2 rounded-sm text-neutral-200 font-mono"
                      />
                      <div className="text-[10px] text-neutral-600">
                        Tip: you can paste plain text or JSON.
                      </div>
                    </div>
                  ) : null}

                  {c.evidenceCites.length > 0 ? (
                    <div className="text-[11px] text-neutral-500">
                      Sources:{" "}
                      {c.evidenceCites.map((n, i) => {
                        const href = citationMap[String(n)]?.url;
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
                                [{n}] {title}
                              </a>
                            ) : (
                              <span className="font-mono">[{n}]</span>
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
                      Accept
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
                    <button
                      type="button"
                      onClick={() => beginEdit(c.path, c.newValue)}
                      data-testid={`enrichment-edit:${c.path}`}
                      className="px-3 py-1.5 text-[11px] rounded-sm border border-neutral-800 text-neutral-300 hover:text-white hover:border-neutral-600 transition-colors"
                    >
                      Edit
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
                  await discardEnrichmentDraft(leadId, draft.draftId);
                  props.onAppendMessage({
                    role: "system",
                    text: "Discarded the suggested profile updates.",
                  });
                  router.refresh();
                } catch (err) {
                  setError(err instanceof Error ? err.message : String(err));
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
              disabled={!draft || isApplying || selected.length === 0}
              data-testid="enrichment-apply-selected"
              onClick={async () => {
                if (!draft) return;
                if (selected.length === 0) return;
                setIsApplying(true);
                setError(null);
                try {
                  await applyEnrichmentDraftSelection(
                    leadId,
                    draft.draftId,
                    selected,
                  );
                  props.onAppendMessage({
                    role: "system",
                    text: `Applied ${selected.length} profile update${selected.length === 1 ? "" : "s"}.`,
                  });
                  router.refresh();
                } catch (err) {
                  setError(err instanceof Error ? err.message : String(err));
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
