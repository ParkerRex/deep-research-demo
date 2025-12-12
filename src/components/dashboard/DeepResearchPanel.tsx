"use client";

import { useMemo, useState } from "react";
import { Markdown } from "@/components/Markdown";
import { getDeepResearchStatus } from "@/lib/deepResearchStatus";
import type { Buyer, Thread } from "@/types";
import { TerminalIcon } from "../Icons";

function getDeepResearchThread(threads: Thread[]) {
  return threads.find((t) => t.title === "Deep Research Dossier") ?? null;
}

export function DeepResearchPanel({ lead }: { lead: Buyer }) {
  const thread = useMemo(
    () => getDeepResearchThread(lead.threads),
    [lead.threads],
  );

  const status = useMemo(() => getDeepResearchStatus(lead), [lead]);

  const [showRawSnapshots, setShowRawSnapshots] = useState(false);

  const running = status.stage !== "complete" && status.stage !== "not_started";
  const hasReport = status.hasReport;

  const stageRank =
    status.stage === "not_started"
      ? 0
      : status.stage === "queued"
        ? 1
        : status.stage === "running"
          ? 2
          : status.stage === "finalizing"
            ? 3
            : status.stage === "complete"
              ? 4
              : 2;

  const steps = [
    { key: "queued", label: "Queued" },
    { key: "running", label: "Researching" },
    { key: "finalizing", label: "Generating dossier" },
    { key: "complete", label: "Ready" },
  ] as const;

  return (
    <section className="border border-neutral-800 p-6 rounded-sm bg-black/20">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-2 text-neutral-500">
          <TerminalIcon className="w-4 h-4" />
          <span className="text-xs font-bold uppercase tracking-widest">
            Deep Research
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`text-[10px] uppercase tracking-widest border px-2 py-1 ${
              running
                ? "border-neutral-700 text-neutral-300"
                : "border-neutral-700 text-white"
            }`}
          >
            {running ? "running" : "complete"}
          </span>
          <span className="text-[10px] text-neutral-600 font-mono">
            {status.snapshotCount} snapshots
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-3">
          <div className="border border-neutral-900 bg-neutral-950/40 p-4">
            <div className="text-xs text-neutral-400 font-mono mb-3">
              What’s happening
            </div>
            <div className="space-y-1.5">
              {steps.map((step, idx) => {
                const stepRank = idx + 1;
                const active = stageRank === stepRank;
                const done = stageRank > stepRank;
                const isLast = idx === steps.length - 1;
                return (
                  <div key={step.key} className="flex items-start gap-3">
                    <div className="flex flex-col items-center pt-0.5">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          done
                            ? "bg-neutral-200"
                            : active
                              ? "aura-shimmer bg-neutral-200"
                              : "bg-neutral-800"
                        }`}
                      />
                      {!isLast && (
                        <span className="mt-1.5 h-4 w-px bg-neutral-900" />
                      )}
                    </div>
                    <span
                      className={`text-[11px] leading-4 ${
                        done
                          ? "text-neutral-200"
                          : active
                            ? "text-white"
                            : "text-neutral-500"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 text-xs text-neutral-500 leading-relaxed">
              {status.stage === "error"
                ? "Deep Research hit an error. Check the latest snapshot and logs."
                : status.stage === "complete"
                  ? "Dossier is ready below."
                  : "Gemini is running background research. We’ll display the dossier immediately once it returns the final output."}
            </div>
          </div>

          <div className="flex justify-between py-2 border-b border-neutral-800/50">
            <span className="text-sm text-neutral-500">Gemini status</span>
            <span className="text-sm text-neutral-200 text-right">
              {lead.researchProgress?.gemini ?? "pending"}
            </span>
          </div>

          <div className="flex justify-between py-2 border-b border-neutral-800/50">
            <span className="text-sm text-neutral-500">Last snapshot</span>
            <span className="text-sm text-neutral-200 text-right">
              {status.lastSnapshot
                ? new Date(status.lastSnapshot.timestamp).toLocaleTimeString(
                    [],
                    {
                      hour: "2-digit",
                      minute: "2-digit",
                    },
                  )
                : "—"}
            </span>
          </div>

          <div className="flex justify-between py-2 border-b border-neutral-800/50">
            <span className="text-sm text-neutral-500">Snapshot status</span>
            <span className="text-sm text-neutral-200 text-right">
              {status.lastSnapshotStatus ?? "—"}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowRawSnapshots((v) => !v)}
            className="text-xs text-neutral-400 hover:text-white transition-colors font-mono"
            disabled={status.snapshotCount === 0}
          >
            {showRawSnapshots ? "Hide raw snapshots" : "Show raw snapshots"}
          </button>

          {showRawSnapshots && status.snapshotMessages.length > 0 && (
            <div className="mt-3 max-h-64 overflow-y-auto custom-scrollbar border border-neutral-900 bg-neutral-950/40 p-3">
              <div className="space-y-2">
                {status.snapshotMessages.slice(-10).map((m) => (
                  <div key={m.id} className="text-[10px] text-neutral-400">
                    <div className="flex justify-between font-mono text-neutral-600 mb-1">
                      <span>snapshot</span>
                      <span>
                        {new Date(m.timestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <div className="whitespace-pre-wrap wrap-break-word">
                      {m.text.slice(0, 2200)}
                      {m.text.length > 2200 ? "\n…(truncated)" : ""}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-2">
          {hasReport ? (
            <div className="border border-neutral-900 bg-neutral-950/40 p-4 max-h-[520px] overflow-y-auto custom-scrollbar">
              <div className="text-xs text-neutral-400 mb-3 font-mono">
                Deep Research Dossier
                {status.reportUpdatedAt ? (
                  <span className="text-neutral-600">
                    {" "}
                    •{" "}
                    {new Date(status.reportUpdatedAt).toLocaleString([], {
                      month: "short",
                      day: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                ) : null}
              </div>
              <Markdown>{status.reportMessage?.text ?? ""}</Markdown>
            </div>
          ) : (
            <div className="border border-neutral-900 bg-neutral-950/40 p-4">
              <div className="text-xs text-neutral-400 font-mono mb-2">
                Waiting for dossier…
              </div>
              <div className="text-sm text-neutral-500">
                {thread
                  ? "We’ll show the full report here as soon as Gemini returns it."
                  : "No Deep Research thread yet. Create a lead to start research."}
              </div>
              {running && (
                <div className="mt-4 h-1 w-full bg-neutral-900 rounded-full overflow-hidden">
                  <div className="h-full w-1/3 aura-shimmer" />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
