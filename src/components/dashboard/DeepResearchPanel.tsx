"use client";

import { useMemo, useState } from "react";
import type { Buyer, Thread } from "@/types";
import { TerminalIcon } from "../Icons";

function getDeepResearchThread(threads: Thread[]) {
  return threads.find((t) => t.title === "Deep Research Dossier") ?? null;
}

function extractSnapshotStatus(content: string) {
  const match = content.match(/^status:\s*(.+)$/m);
  return match?.[1]?.trim() ?? null;
}

export function DeepResearchPanel({ lead }: { lead: Buyer }) {
  const thread = useMemo(
    () => getDeepResearchThread(lead.threads),
    [lead.threads],
  );

  const { snapshotMessages, lastSnapshot, lastSnapshotStatus, reportMessage } =
    useMemo(() => {
      const messages = thread?.messages ?? [];

      const snapshotMessages = messages
        .filter((m) => m.role === "system")
        .filter((m) => m.text.startsWith("Deep Research snapshot"));

      const lastSnapshot =
        snapshotMessages.length > 0
          ? snapshotMessages[snapshotMessages.length - 1]
          : null;

      const lastSnapshotStatus = lastSnapshot
        ? extractSnapshotStatus(lastSnapshot.text)
        : null;

      const modelMessages = messages.filter((m) => m.role === "model");
      const reportMessage =
        modelMessages.length > 0
          ? modelMessages[modelMessages.length - 1]
          : null;

      return {
        snapshotMessages,
        lastSnapshot,
        lastSnapshotStatus,
        reportMessage,
      };
    }, [thread]);

  const [showRawSnapshots, setShowRawSnapshots] = useState(false);

  const running = lead.researchProgress?.gemini !== "complete";
  const hasReport = Boolean(reportMessage?.text?.trim());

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
                ? "border-neutral-700 text-neutral-300 animate-pulse"
                : "border-neutral-700 text-white"
            }`}
          >
            {running ? "running" : "complete"}
          </span>
          <span className="text-[10px] text-neutral-600 font-mono">
            {snapshotMessages.length} snapshots
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-3">
          <div className="flex justify-between py-2 border-b border-neutral-800/50">
            <span className="text-sm text-neutral-500">Gemini status</span>
            <span className="text-sm text-neutral-200 text-right">
              {lead.researchProgress?.gemini ?? "pending"}
            </span>
          </div>

          <div className="flex justify-between py-2 border-b border-neutral-800/50">
            <span className="text-sm text-neutral-500">Last snapshot</span>
            <span className="text-sm text-neutral-200 text-right">
              {lastSnapshot
                ? new Date(lastSnapshot.timestamp).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "—"}
            </span>
          </div>

          <div className="flex justify-between py-2 border-b border-neutral-800/50">
            <span className="text-sm text-neutral-500">Snapshot status</span>
            <span className="text-sm text-neutral-200 text-right">
              {lastSnapshotStatus ?? "—"}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowRawSnapshots((v) => !v)}
            className="text-xs text-neutral-400 hover:text-white transition-colors font-mono"
            disabled={snapshotMessages.length === 0}
          >
            {showRawSnapshots ? "Hide raw snapshots" : "Show raw snapshots"}
          </button>

          {showRawSnapshots && snapshotMessages.length > 0 && (
            <div className="mt-3 max-h-64 overflow-y-auto custom-scrollbar border border-neutral-900 bg-neutral-950/40 p-3">
              <div className="space-y-2">
                {snapshotMessages.slice(-10).map((m) => (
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
                {reportMessage?.timestamp ? (
                  <span className="text-neutral-600">
                    {" "}
                    •{" "}
                    {new Date(reportMessage.timestamp).toLocaleString([], {
                      month: "short",
                      day: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                ) : null}
              </div>
              <div className="whitespace-pre-wrap wrap-break-word text-xs leading-relaxed text-neutral-200">
                {reportMessage?.text}
              </div>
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
                  <div className="h-full w-1/3 bg-neutral-600 animate-pulse" />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
