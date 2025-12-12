"use client";

import { useMemo, useState } from "react";
import { getDeepResearchStatus } from "@/lib/deepResearchStatus";
import type { Buyer } from "@/types";
import { DevToolsPopout } from "../dev/DevToolsPopout";
import { DocumentIcon } from "../Icons";
import {
  DeepResearchAutoRefresh,
  type DeepResearchAutoRefreshState,
} from "./DeepResearchAutoRefresh";

interface DossierHeaderProps {
  lead: Buyer;
  onGenerateCMA: () => void;
}

export function DossierHeader({ lead, onGenerateCMA }: DossierHeaderProps) {
  const [refreshState, setRefreshState] =
    useState<DeepResearchAutoRefreshState>({
      isRefreshing: false,
      error: null,
      stopped: false,
    });

  const status = useMemo(() => getDeepResearchStatus(lead), [lead]);
  const shouldPoll =
    lead.researchProgress?.gemini !== "complete" ||
    lead.firstName === "Researching...";

  const statusTone =
    status.stage === "complete"
      ? "border-neutral-700 text-white"
      : status.stage === "error"
        ? "border-red-900/60 text-red-200"
        : "border-neutral-700 text-neutral-200";

  return (
    <header className="h-20 border-b border-neutral-900 flex items-center justify-between px-8 bg-neutral-950/80 backdrop-blur-sm z-10">
      <DeepResearchAutoRefresh
        leadId={lead.id}
        enabled={shouldPoll}
        onStateChange={setRefreshState}
      />
      <div className="flex items-baseline gap-4">
        <h2 className="text-3xl font-serif text-white">
          {lead.firstName} {lead.lastName}
        </h2>
        <span className="font-mono text-sm text-neutral-500">{lead.id}</span>
      </div>
      <div className="flex items-center gap-3">
        {status.stage !== "not_started" && (
          <div
            className={`flex items-center gap-2 px-3 py-2 border rounded-sm ${statusTone}`}
          >
            <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-500">
              Deep Research
            </span>
            <span
              className={`text-[10px] font-bold uppercase tracking-widest ${
                status.stage === "complete"
                  ? "text-white"
                  : status.stage === "error"
                    ? "text-red-200"
                    : "text-neutral-200"
              }`}
            >
              {status.label}
            </span>
            {refreshState.isRefreshing && (
              <span className="text-[10px] font-mono text-neutral-500 animate-pulse">
                updating…
              </span>
            )}
            {status.lastUpdateAt && (
              <span className="text-[10px] font-mono text-neutral-600">
                {new Date(status.lastUpdateAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            )}
          </div>
        )}

        <DevToolsPopout lead={lead} refreshState={refreshState} />
        <button
          type="button"
          onClick={onGenerateCMA}
          className="flex items-center gap-2 px-4 py-2 bg-white text-black text-xs font-bold uppercase tracking-wider hover:bg-neutral-200 transition-colors rounded-sm"
        >
          <DocumentIcon className="w-3 h-3" /> Generate CMA
        </button>
        {refreshState.error && (
          <span
            className="text-xs text-red-400 max-w-[420px] truncate"
            title={refreshState.error}
          >
            {refreshState.error}
          </span>
        )}
      </div>
    </header>
  );
}
