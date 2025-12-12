import type { Buyer, ChatMessage, Thread } from "@/types";

export type DeepResearchStage =
  | "not_started"
  | "queued"
  | "running"
  | "finalizing"
  | "complete"
  | "error";

export type DeepResearchStatus = {
  stage: DeepResearchStage;
  label: string;
  lastUpdateAt: Date | null;
  snapshotCount: number;
  lastSnapshotStatus: string | null;
  hasReport: boolean;
  reportUpdatedAt: Date | null;
  thread: Thread | null;
  lastSnapshot: ChatMessage | null;
  snapshotMessages: ChatMessage[];
  reportMessage: ChatMessage | null;
};

export function getDeepResearchThread(threads: Thread[]) {
  return threads.find((t) => t.title === "Deep Research Dossier") ?? null;
}

export function extractSnapshotStatus(content: string) {
  const match = content.match(/^status:\s*(.+)$/m);
  return match?.[1]?.trim() ?? null;
}

export function getDeepResearchSnapshotMessages(messages: ChatMessage[]) {
  return messages
    .filter((m) => m.role === "system")
    .filter((m) => m.text.startsWith("Deep Research snapshot"));
}

function getLastModelMessage(messages: ChatMessage[]) {
  const modelMessages = messages.filter((m) => m.role === "model");
  return modelMessages.length > 0
    ? modelMessages[modelMessages.length - 1]
    : null;
}

function normalizeStatus(raw: string | null) {
  return raw?.trim().toLowerCase() ?? null;
}

function deriveStage(args: {
  gemini: Buyer["researchProgress"]["gemini"] | null;
  lastSnapshotStatus: string | null;
  hasReport: boolean;
  hasThread: boolean;
}) {
  if (args.gemini === "complete" || args.hasReport) return "complete" as const;

  const normalized = normalizeStatus(args.lastSnapshotStatus);
  if (normalized) {
    if (/(fail|error|cancel|expired|denied)/i.test(normalized))
      return "error" as const;
    if (/(completed|complete|done)/i.test(normalized))
      return args.hasReport ? ("complete" as const) : ("finalizing" as const);
    if (/(queued|pending)/i.test(normalized)) return "queued" as const;
    if (/(running|in_progress|processing|active)/i.test(normalized))
      return "running" as const;
  }

  if (args.gemini === "analyzing") return args.hasThread ? "running" : "queued";
  if (args.gemini === "pending")
    return args.hasThread ? "queued" : "not_started";
  return args.hasThread ? "queued" : "not_started";
}

function stageLabel(stage: DeepResearchStage) {
  switch (stage) {
    case "not_started":
      return "not started";
    case "queued":
      return "queued";
    case "running":
      return "running";
    case "finalizing":
      return "finalizing";
    case "complete":
      return "complete";
    case "error":
      return "needs attention";
  }
}

export function getDeepResearchStatus(lead: Buyer): DeepResearchStatus {
  const thread = getDeepResearchThread(lead.threads);
  const messages = thread?.messages ?? [];

  const snapshotMessages = getDeepResearchSnapshotMessages(messages);
  const lastSnapshot =
    snapshotMessages.length > 0
      ? snapshotMessages[snapshotMessages.length - 1]
      : null;
  const lastSnapshotStatus = lastSnapshot
    ? extractSnapshotStatus(lastSnapshot.text)
    : null;

  const reportMessage = getLastModelMessage(messages);
  const hasReport = Boolean(reportMessage?.text?.trim());

  const stage = deriveStage({
    gemini: lead.researchProgress?.gemini ?? null,
    lastSnapshotStatus,
    hasReport,
    hasThread: Boolean(thread),
  });

  return {
    stage,
    label: stageLabel(stage),
    lastUpdateAt: lastSnapshot?.timestamp ?? reportMessage?.timestamp ?? null,
    snapshotCount: snapshotMessages.length,
    lastSnapshotStatus,
    hasReport,
    reportUpdatedAt: reportMessage?.timestamp ?? null,
    thread,
    lastSnapshot,
    snapshotMessages,
    reportMessage,
  };
}
