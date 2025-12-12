"use client";

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { getDeepResearchStatus } from "@/lib/deepResearchStatus";
import type { Buyer } from "@/types";
import type { DeepResearchAutoRefreshState } from "../dashboard/DeepResearchAutoRefresh";
import { TerminalIcon } from "../Icons";

async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // ignore
  }
}

export function DevToolsPopout(props: {
  lead: Buyer;
  refreshState: DeepResearchAutoRefreshState;
}) {
  const searchParams = useSearchParams();
  const enabled = searchParams.get("dev") === "1";
  const [open, setOpen] = useState(false);
  const [expandedSnapshotId, setExpandedSnapshotId] = useState<string | null>(
    null,
  );

  const status = useMemo(() => getDeepResearchStatus(props.lead), [props.lead]);

  if (!enabled) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="px-2 py-2 border border-neutral-900 bg-neutral-950/40 hover:bg-neutral-900 transition-colors rounded-sm"
        title="Dev tools"
        aria-label="Dev tools"
      >
        <TerminalIcon className="w-4 h-4 text-neutral-500" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            className="absolute inset-0 bg-black/60"
            aria-label="Close dev tools"
            onClick={() => setOpen(false)}
          />
          <aside className="absolute right-0 top-0 h-full w-[520px] max-w-[92vw] border-l border-neutral-800 bg-neutral-950 text-neutral-200 shadow-[0_0_120px_rgba(0,0,0,0.8)]">
            <div className="h-14 px-4 border-b border-neutral-900 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TerminalIcon className="w-4 h-4 text-neutral-400" />
                <span className="text-xs font-bold uppercase tracking-widest text-neutral-400">
                  Dev tools
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-xs text-neutral-400 hover:text-white transition-colors"
              >
                Close
              </button>
            </div>

            <div className="h-[calc(100%-3.5rem)] overflow-y-auto custom-scrollbar p-4 space-y-6">
              <section className="border border-neutral-900 bg-neutral-950/40 p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-xs font-mono text-neutral-400">
                    Deep Research
                  </div>
                  <div className="flex items-center gap-2">
                    {props.refreshState.isRefreshing ? (
                      <span className="text-[10px] font-mono text-neutral-500 animate-pulse">
                        updating…
                      </span>
                    ) : null}
                    {props.refreshState.stopped ? (
                      <span className="text-[10px] font-mono text-red-300">
                        polling stopped
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="flex justify-between gap-3 border-b border-neutral-900/60 py-2">
                    <span className="text-neutral-500">Stage</span>
                    <span className="text-neutral-200">{status.label}</span>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-neutral-900/60 py-2">
                    <span className="text-neutral-500">Gemini</span>
                    <span className="text-neutral-200">
                      {props.lead.researchProgress?.gemini ?? "—"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-neutral-900/60 py-2">
                    <span className="text-neutral-500">Last snapshot</span>
                    <span className="text-neutral-200">
                      {status.lastSnapshot?.timestamp
                        ? new Date(
                            status.lastSnapshot.timestamp,
                          ).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "—"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-neutral-900/60 py-2">
                    <span className="text-neutral-500">Snapshot status</span>
                    <span className="text-neutral-200">
                      {status.lastSnapshotStatus ?? "—"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-neutral-900/60 py-2">
                    <span className="text-neutral-500">Snapshots</span>
                    <span className="text-neutral-200">
                      {status.snapshotCount}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 border-b border-neutral-900/60 py-2">
                    <span className="text-neutral-500">Thread</span>
                    <span className="text-neutral-200 font-mono truncate">
                      {status.thread?.id ?? "—"}
                    </span>
                  </div>
                </div>

                {props.refreshState.error ? (
                  <div className="mt-3 text-xs text-red-300 whitespace-pre-wrap">
                    {props.refreshState.error}
                  </div>
                ) : null}
              </section>

              <section className="border border-neutral-900 bg-neutral-950/40 p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-xs font-mono text-neutral-400">Logs</div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="text-[10px] font-mono text-neutral-500 hover:text-white transition-colors"
                      onClick={() =>
                        void copyToClipboard(
                          (props.lead.researchProgress?.logs ?? []).join("\n"),
                        )
                      }
                    >
                      Copy
                    </button>
                  </div>
                </div>
                <div className="max-h-56 overflow-y-auto custom-scrollbar border border-neutral-900 bg-black/20 p-3">
                  <div className="space-y-1">
                    {(props.lead.researchProgress?.logs ?? []).length === 0 ? (
                      <div className="text-xs text-neutral-600">No logs.</div>
                    ) : (
                      (props.lead.researchProgress?.logs ?? []).map(
                        (line, idx) => (
                          <div
                            key={`${idx}-${line}`}
                            className="text-[11px] font-mono text-neutral-400 whitespace-pre-wrap"
                          >
                            {line}
                          </div>
                        ),
                      )
                    )}
                  </div>
                </div>
              </section>

              <section className="border border-neutral-900 bg-neutral-950/40 p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-xs font-mono text-neutral-400">
                    Snapshots
                  </div>
                  <button
                    type="button"
                    className="text-[10px] font-mono text-neutral-500 hover:text-white transition-colors"
                    disabled={!status.lastSnapshot}
                    onClick={() =>
                      status.lastSnapshot
                        ? void copyToClipboard(status.lastSnapshot.text)
                        : undefined
                    }
                  >
                    Copy latest
                  </button>
                </div>

                {status.snapshotMessages.length === 0 ? (
                  <div className="text-xs text-neutral-600">No snapshots.</div>
                ) : (
                  <div className="space-y-2">
                    {status.snapshotMessages.slice(-15).map((m) => {
                      const expanded = expandedSnapshotId === m.id;
                      return (
                        <div key={m.id} className="border border-neutral-900">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSnapshotId(expanded ? null : m.id)
                            }
                            className="w-full px-3 py-2 flex items-center justify-between gap-3 text-left hover:bg-neutral-900/40 transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-[10px] font-mono text-neutral-500">
                                {new Date(m.timestamp).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </div>
                              <div className="text-xs text-neutral-200 truncate">
                                {m.text.split("\n").find(Boolean) ?? "snapshot"}
                              </div>
                            </div>
                            <div className="text-[10px] font-mono text-neutral-600">
                              {expanded ? "hide" : "view"}
                            </div>
                          </button>
                          {expanded && (
                            <div className="px-3 pb-3">
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  className="text-[10px] font-mono text-neutral-500 hover:text-white transition-colors"
                                  onClick={() => void copyToClipboard(m.text)}
                                >
                                  Copy
                                </button>
                              </div>
                              <pre className="mt-2 max-h-64 overflow-y-auto custom-scrollbar whitespace-pre-wrap text-[10px] text-neutral-400 bg-black/20 border border-neutral-900 p-3">
                                {m.text}
                              </pre>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
