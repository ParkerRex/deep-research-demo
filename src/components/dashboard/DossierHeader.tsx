"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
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
                setIsRefreshing(true);
                await refreshDeepResearch(lead.id);
                router.refresh();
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
      </div>
    </header>
  );
}
