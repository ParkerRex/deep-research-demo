"use client";

import { useEffect, useState } from "react";
import { seedDemoData } from "@/actions/seed-demo";
import { generateCMA } from "@/app/actions";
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

export default function AgentDashboard({ leads }: AgentDashboardProps) {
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

  const selectedLead = localLeads.find((l) => l.id === selectedLeadId);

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
                  <StrategyInsight strategy={selectedLead.strategy} />
                  <Timeline timeline={selectedLead.timeline} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <PersonalDossier lead={selectedLead} />
                  <AssetsSignals
                    assets={selectedLead.assets}
                    social={selectedLead.social}
                  />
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
