import type { Buyer } from "@/types";
import { TerminalIcon } from "../Icons";

interface ResearchViewProps {
  researchProgress: Buyer["researchProgress"];
}

export function ResearchView({ researchProgress }: ResearchViewProps) {
  if (!researchProgress) return null;

  const status =
    researchProgress.gemini === "complete"
      ? "ready"
      : researchProgress.gemini === "analyzing"
        ? "preparing"
        : "starting";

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
              researchProgress.gemini === "complete"
                ? "text-white"
                : "text-neutral-500 animate-pulse"
            }`}
          >
            {status}
          </span>
        </div>
        <div className="w-full bg-neutral-900 h-1 rounded-full overflow-hidden">
          <div
            className={`h-full bg-neutral-600 transition-all duration-1000 ${
              researchProgress.gemini === "complete"
                ? "w-full"
                : researchProgress.gemini === "analyzing"
                  ? "w-2/3"
                  : "w-1/3"
            }`}
          />
        </div>

        <p className="text-xs text-neutral-500 leading-relaxed pt-3">
          We’re preparing your personalized report. You’ll see it here as soon
          as it’s ready.
        </p>
      </div>
    </div>
  );
}
