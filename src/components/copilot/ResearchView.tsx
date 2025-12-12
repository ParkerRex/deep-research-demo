import { getDeepResearchStatus } from "@/lib/deepResearchStatus";
import type { Buyer } from "@/types";
import { TerminalIcon } from "../Icons";

interface ResearchViewProps {
  lead: Buyer;
}

export function ResearchView({ lead }: ResearchViewProps) {
  const status = getDeepResearchStatus(lead);
  const progress =
    status.stage === "complete"
      ? 100
      : status.stage === "finalizing"
        ? 85
        : status.stage === "running"
          ? 66
          : status.stage === "queued"
            ? 33
            : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 pb-4 border-b border-neutral-800">
        <TerminalIcon className="w-4 h-4 text-neutral-400" />
        <span className="text-xs font-mono text-neutral-400 uppercase tracking-widest">
          Gemini Deep Research
        </span>
      </div>

      <div className="space-y-3">
        <div className="flex justify-between items-center">
          <span className="text-xs text-neutral-400">Report status</span>
          <span
            className={`text-[10px] uppercase ${
              status.stage === "complete"
                ? "text-white"
                : status.stage === "error"
                  ? "text-red-300"
                  : "text-neutral-500 animate-pulse"
            }`}
          >
            {status.label}
          </span>
        </div>
        <div className="w-full bg-neutral-900 h-1 rounded-full overflow-hidden">
          <div
            className="h-full bg-neutral-600 transition-all duration-1000"
            style={{ width: `${progress}%` }}
          />
        </div>

        <p className="text-xs text-neutral-500 leading-relaxed pt-3">
          {status.stage === "complete"
            ? "Your report is ready."
            : status.stage === "error"
              ? "Deep Research hit an error. Open the dossier panel for details."
              : "We’re preparing your personalized report. You’ll see it here as soon as it’s ready."}
        </p>
      </div>
    </div>
  );
}
