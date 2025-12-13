"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { generateCMA } from "@/actions/dossier";
import { seedDemoData } from "@/actions/seed-demo";
import { getDeepResearchStatus } from "@/lib/deepResearchStatus";
import type { Buyer, LeadStatus, Thread } from "@/types";
import Copilot from "./Copilot";
import { AssetsSignals } from "./dashboard/AssetsSignals";
import { DeepResearchPanel } from "./dashboard/DeepResearchPanel";
import { DossierHeader } from "./dashboard/DossierHeader";
import { KeyMetricsRow } from "./dashboard/KeyMetricsRow";
import { PersonalDossier } from "./dashboard/PersonalDossier";
import { Sidebar } from "./dashboard/Sidebar";
import { StrategyInsight } from "./dashboard/StrategyInsight";
import { Timeline } from "./dashboard/Timeline";

interface AgentDashboardProps {
  leads: Buyer[];
}

function extractAfterLabel(text: string, label: string) {
  const re = new RegExp(
    String.raw`(?:^|\n)\s*(?:[-*]\s*)?(?:\*\*)?${label}(?:\*\*)?\s*:\s*([^\n]+)`,
    "i",
  );
  const match = text.match(re);
  return match?.[1]?.trim() ?? null;
}

function ReportInsightCard({ reportText }: { reportText: string }) {
  const verdict =
    extractAfterLabel(reportText, "Verdict") ??
    extractAfterLabel(reportText, "Executive Summary") ??
    null;
  const recommendedApproach =
    extractAfterLabel(reportText, "Recommended Approach") ??
    extractAfterLabel(reportText, "Approach") ??
    null;

  return (
    <div className="col-span-12 lg:col-span-8 bg-neutral-900/20 border border-neutral-800 p-8 relative overflow-hidden rounded-sm">
      <div className="absolute top-0 right-0 p-4 opacity-[0.06]">
        <div className="w-32 h-32 rounded-full border border-white/20" />
      </div>
      <div className="relative z-10">
        <div className="flex items-center gap-2 mb-6 text-neutral-500">
          <span className="text-xs font-bold uppercase tracking-widest">
            Strategic Insight
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 border-t border-neutral-800 pt-6">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 block mb-2">
              Verdict
            </span>
            <p className="text-sm leading-relaxed text-neutral-200">
              {verdict ?? "—"}
            </p>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 block mb-2">
              Recommended approach
            </span>
            <p className="text-sm leading-relaxed text-neutral-200">
              {recommendedApproach ?? "—"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AgentDashboard({ leads }: AgentDashboardProps) {
  const searchParams = useSearchParams();
  const leadIdFromUrl = searchParams.get("leadId");

  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(
    leads.length > 0 ? leads[0].id : null,
  );
  const [filter] = useState<LeadStatus | "all">("all");
  const [localLeads, setLocalLeads] = useState(leads);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Sync props to local state
  useEffect(() => {
    setLocalLeads(leads);
  }, [leads]);

  useEffect(() => {
    if (leads.length > 0 && !selectedLeadId) {
      setSelectedLeadId(leads[0].id);
    }
  }, [leads, selectedLeadId]);

  useEffect(() => {
    if (!leadIdFromUrl) return;
    const exists = localLeads.some((l) => l.id === leadIdFromUrl);
    if (!exists) return;
    if (selectedLeadId === leadIdFromUrl) return;
    setSelectedLeadId(leadIdFromUrl);
  }, [leadIdFromUrl, localLeads, selectedLeadId]);

  const selectedLead = localLeads.find((l) => l.id === selectedLeadId);
  const deepResearchStatus = useMemo(
    () => (selectedLead ? getDeepResearchStatus(selectedLead) : null),
    [selectedLead],
  );

  const hasStrategy = Boolean(
    selectedLead &&
      (selectedLead.strategy.compliment.trim() ||
        selectedLead.strategy.commonGround.trim() ||
        selectedLead.strategy.suggestedApproach.trim()),
  );
  const showReportInsightFallback = Boolean(
    selectedLead && !hasStrategy && deepResearchStatus?.hasReport,
  );

  const hasPersonal = Boolean(
    selectedLead &&
      ((selectedLead.jobTitle?.trim() ?? "") ||
        selectedLead.placeOfWork.trim() ||
        selectedLead.spouseName?.trim() ||
        selectedLead.kids.length > 0 ||
        selectedLead.currentProperties.some((p) => p.address.trim())),
  );

  const netWorth = selectedLead?.assets.estimatedNetWorth.trim() ?? "";
  const hasAssetsSignals = Boolean(
    selectedLead &&
      ((selectedLead.assets.vehicles?.length ?? 0) > 0 ||
        selectedLead.social.posts.length > 0 ||
        (netWorth !== "" &&
          netWorth !== "Unknown" &&
          netWorth !== "Analyzing...")),
  );

  const filteredLeads =
    filter === "all"
      ? localLeads
      : localLeads.filter((l) => l.status === filter);

  // Handler for Copilot to update threads
  const handleUpdateThreads = (leadId: string, updatedThreads: Thread[]) => {
    setLocalLeads((prev) =>
      prev.map((l) => {
        if (l.id === leadId) {
          return { ...l, threads: updatedThreads };
        }
        return l;
      }),
    );
  };

  const handleGenerateCMA = async () => {
    if (!selectedLead) return;

    const cmaEventId = `t${Date.now()}`;
    const threadId = `th-cma-${Date.now()}`;

    const newThread = {
      id: threadId,
      title: "CMA Analysis",
      type: "cma" as const,
      messages: [
        {
          id: "system-init",
          role: "system" as const,
          text: "Initializing Comparative Market Analysis...",
          timestamp: new Date(),
        },
      ],
    };

    const updatedLeads = localLeads.map((l) => {
      if (l.id === selectedLead.id) {
        return {
          ...l,
          threads: [...l.threads, newThread],
          timeline: [
            {
              id: cmaEventId,
              type: "cma" as const,
              description: "Market Analysis Generated",
              timestamp: new Date().toISOString(),
            },
            ...l.timeline,
          ],
        };
      }
      return l;
    });
    setLocalLeads(updatedLeads);

    const summary = await generateCMA(selectedLead);

    setLocalLeads((prev) =>
      prev.map((l) => {
        if (l.id === selectedLead.id) {
          const updatedThreads = l.threads.map((t) => {
            if (t.id === threadId) {
              return {
                ...t,
                messages: [
                  ...t.messages,
                  {
                    id: `msg-${Date.now()}`,
                    role: "model" as const,
                    text: summary,
                    timestamp: new Date(),
                  },
                ],
              };
            }
            return t;
          });

          return { ...l, threads: updatedThreads };
        }
        return l;
      }),
    );
  };

  return (
    <div className="flex h-screen w-full bg-neutral-950 text-neutral-200 font-sans overflow-hidden">
      <Sidebar
        leads={filteredLeads}
        selectedLeadId={selectedLeadId}
        onSelectLead={setSelectedLeadId}
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
      />

      <div className="flex-1 flex flex-col h-full overflow-hidden bg-neutral-950 relative">
        {selectedLead ? (
          <>
            <DossierHeader
              lead={selectedLead}
              onGenerateCMA={handleGenerateCMA}
            />

            <main className="flex-1 overflow-y-auto p-8 custom-scrollbar">
              <div className="max-w-6xl mx-auto space-y-8">
                <KeyMetricsRow lead={selectedLead} />

                <DeepResearchPanel lead={selectedLead} />

                <div className="grid grid-cols-12 gap-6">
                  {hasStrategy ? (
                    <StrategyInsight strategy={selectedLead.strategy} />
                  ) : showReportInsightFallback ? (
                    <ReportInsightCard
                      reportText={deepResearchStatus?.reportMessage?.text ?? ""}
                    />
                  ) : null}
                  <Timeline timeline={selectedLead.timeline} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {hasPersonal ? <PersonalDossier lead={selectedLead} /> : null}
                  {hasAssetsSignals ? (
                    <AssetsSignals
                      assets={selectedLead.assets}
                      social={selectedLead.social}
                    />
                  ) : null}
                </div>
              </div>
            </main>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-neutral-600 space-y-4">
            <div className="w-16 h-16 rounded-full bg-neutral-900 flex items-center justify-center">
              <span className="text-3xl">📭</span>
            </div>
            <div className="text-center">
              <h3 className="text-xl font-medium text-neutral-400 mb-2">
                No leads selected
              </h3>
              <p className="max-w-xs mx-auto text-sm mb-6">
                Select a lead from the sidebar to view their dossier, or capture
                a new lead from the home page.
              </p>
              <button
                type="button"
                onClick={async () => {
                  const result = await seedDemoData();
                  if (result.success) {
                    // But we need the LEADS prop to update first.
                    // Let's just reload the page for simplicity in a demo tool.
                    window.location.reload();
                  }
                }}
                className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded-md text-sm transition-colors"
              >
                Load Demo Data
              </button>
            </div>
          </div>
        )}
      </div>

      <Copilot
        currentLead={selectedLead}
        onUpdateThreads={handleUpdateThreads}
      />
    </div>
  );
}
