import type { Buyer } from "@/types";
import { TerminalIcon } from "../Icons";

interface ResearchViewProps {
  researchProgress: Buyer["researchProgress"];
}

export function ResearchView({ researchProgress }: ResearchViewProps) {
  if (!researchProgress) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 pb-4 border-b border-neutral-800">
        <TerminalIcon className="w-4 h-4 text-neutral-400" />
        <span className="text-xs font-mono text-neutral-400 uppercase tracking-widest">
          System Logs
        </span>
      </div>

      {/* Progress Indicators */}
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <span className="text-xs text-neutral-400">OSINT Scrapers</span>
          <span
            className={`text-[10px] uppercase ${researchProgress.osint === "complete" ? "text-white" : "text-neutral-500 animate-pulse"}`}
          >
            {researchProgress.osint}
          </span>
        </div>
        <div className="w-full bg-neutral-900 h-1 rounded-full overflow-hidden">
          <div
            className={`h-full bg-neutral-500 transition-all duration-1000 ${researchProgress.osint === "complete" ? "w-full" : "w-1/2"}`}
          />
        </div>

        <div className="flex justify-between items-center mt-4">
          <span className="text-xs text-neutral-400">Gemini Neural Engine</span>
          <span
            className={`text-[10px] uppercase ${researchProgress.gemini === "complete" ? "text-white" : "text-neutral-600"}`}
          >
            {researchProgress.gemini}
          </span>
        </div>
        <div className="w-full bg-neutral-900 h-1 rounded-full overflow-hidden">
          <div
            className={`h-full bg-neutral-600 transition-all duration-1000 ${researchProgress.gemini === "complete" ? "w-full" : "w-0"}`}
          />
        </div>
      </div>

      {/* Console Output */}
      <div className="font-mono text-[10px] leading-relaxed text-neutral-500 space-y-1 mt-6">
        {researchProgress.logs.map((log, i) => (
          <div key={`${i}-${log.substring(0, 10)}`} className="flex gap-2">
            <span className="text-neutral-700">
              {(i + 1).toString().padStart(2, "0")}
            </span>
            <span className="text-neutral-400">{log}</span>
          </div>
        ))}
        {researchProgress.gemini !== "complete" && (
          <div className="animate-pulse text-neutral-400">_</div>
        )}
      </div>
    </div>
  );
}
