"use client";

import { useEffect, useState } from "react";
import { generateCMA } from "@/app/actions";
import type { Buyer, LeadStatus, Thread } from "@/types";
import Copilot from "./Copilot";
import { AssetsSignals } from "./dashboard/AssetsSignals";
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
          <div className="flex items-center justify-center h-full text-neutral-700">
            <span className="font-serif italic">Select a client dossier</span>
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
