"use client";

import { Loader2 } from "lucide-react";

export function AgentActivityLoader() {
  return (
    <div className="w-full max-w-md mx-auto border border-white/12 bg-black/30 backdrop-blur-md px-6 py-5 shadow-[0_40px_120px_rgba(0,0,0,0.7)]">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-xs tracking-[0.2em] uppercase text-white/50">
            Aura Estates
          </div>
          <h3 className="text-2xl font-serif font-medium text-white tracking-tight mt-2">
            Preparing your report
          </h3>
          <p className="text-sm text-white/60 mt-2 tracking-wide">
            This usually takes under a minute.
          </p>
        </div>

        <div className="shrink-0 w-11 h-11 border border-white/15 bg-black/20 flex items-center justify-center">
          <Loader2 className="w-5 h-5 text-white/80 animate-spin" />
        </div>
      </div>
    </div>
  );
}
