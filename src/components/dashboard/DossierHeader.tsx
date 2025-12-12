"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { refreshDeepResearch } from "@/actions/deep-research";
import type { Buyer } from "@/types";
import { DocumentIcon } from "../Icons";

interface DossierHeaderProps {
  lead: Buyer;
  onGenerateCMA: () => void;
}

export function DossierHeader({ lead, onGenerateCMA }: DossierHeaderProps) {
  const router = useRouter();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  // Demo-friendly auto-polling so the dashboard shows progress without user clicks.
  useEffect(() => {
    const shouldPoll =
      lead.researchProgress?.gemini !== "complete" ||
      lead.firstName === "Researching...";
    if (!shouldPoll) return;

    let cancelled = false;
    const interval = setInterval(async () => {
      if (cancelled) return;
      try {
        const result = await refreshDeepResearch(lead.id);
        if (cancelled) return;
        if (result.ok) {
          setRefreshError(null);
          router.refresh();
          return;
        }

        const message =
          "message" in result && typeof result.message === "string"
            ? result.message
            : `Refresh failed: ${result.status}`;
        setRefreshError(message);

        // If we don't have the necessary data to refresh, stop auto-polling.
        if (
          result.status === "missing_buyer" ||
          result.status === "missing_thread" ||
          result.status === "missing_interaction_id"
        ) {
          cancelled = true;
          clearInterval(interval);
        }
      } catch (err) {
        setRefreshError(
          err instanceof Error ? err.message : "Refresh failed (unknown error)",
        );
      }
    }, 10_000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [lead.id, lead.firstName, lead.researchProgress?.gemini, router]);

  return (
    <header className="h-20 border-b border-neutral-900 flex items-center justify-between px-8 bg-neutral-950/80 backdrop-blur-sm z-10">
      <div className="flex items-baseline gap-4">
        <h2 className="text-3xl font-serif text-white">
          {lead.firstName} {lead.lastName}
        </h2>
        <span className="font-mono text-sm text-neutral-500">{lead.id}</span>
      </div>
      <div className="flex items-center gap-3">
        {lead.researchProgress?.gemini !== "complete" && (
          <button
            type="button"
            disabled={isRefreshing}
            onClick={async () => {
              try {
                setRefreshError(null);
                setIsRefreshing(true);
                const result = await refreshDeepResearch(lead.id);
                if (result.ok) {
                  router.refresh();
                } else {
                  setRefreshError(
                    "message" in result && typeof result.message === "string"
                      ? result.message
                      : `Refresh failed: ${result.status}`,
                  );
                }
              } finally {
                setIsRefreshing(false);
              }
            }}
            className="flex items-center gap-2 px-4 py-2 border border-neutral-700 text-neutral-200 text-xs font-bold uppercase tracking-wider hover:bg-neutral-900 transition-colors rounded-sm disabled:opacity-50"
          >
            {isRefreshing ? "Refreshing…" : "Refresh research"}
          </button>
        )}
        <button
          type="button"
          onClick={onGenerateCMA}
          className="flex items-center gap-2 px-4 py-2 bg-white text-black text-xs font-bold uppercase tracking-wider hover:bg-neutral-200 transition-colors rounded-sm"
        >
          <DocumentIcon className="w-3 h-3" /> Generate CMA
        </button>
        {refreshError && (
          <span
            className="text-xs text-red-400 max-w-[420px] truncate"
            title={refreshError}
          >
            {refreshError}
          </span>
        )}
      </div>
    </header>
  );
}
