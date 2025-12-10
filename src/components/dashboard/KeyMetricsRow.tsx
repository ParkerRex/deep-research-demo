import type { Buyer } from "@/types";

interface KeyMetricsRowProps {
  lead: Buyer;
}

export function KeyMetricsRow({ lead }: KeyMetricsRowProps) {
  return (
    <div className="grid grid-cols-4 gap-4">
      <div className="p-5 bg-neutral-900/40 border border-neutral-800/60 rounded-sm">
        <span className="text-[10px] uppercase tracking-[0.2em] text-neutral-500 block mb-2">
          Net Worth
        </span>
        <span className="font-mono text-2xl text-white">
          {lead.assets.estimatedNetWorth}
        </span>
      </div>
      <div className="p-5 bg-neutral-900/40 border border-neutral-800/60 rounded-sm">
        <span className="text-[10px] uppercase tracking-[0.2em] text-neutral-500 block mb-2">
          Buying Power
        </span>
        <span className="font-mono text-xl text-white">
          {lead.assets.buyingPower}
        </span>
      </div>
      <div className="p-5 bg-neutral-900/40 border border-neutral-800/60 rounded-sm">
        <span className="text-[10px] uppercase tracking-[0.2em] text-neutral-500 block mb-2">
          Location
        </span>
        <span className="font-serif text-lg text-neutral-300 truncate">
          {lead.social.recentLocation || "Unknown"}
        </span>
      </div>
      <div className="p-5 bg-neutral-900/40 border border-neutral-800/60 rounded-sm">
        <span className="text-[10px] uppercase tracking-[0.2em] text-neutral-500 block mb-2">
          Intent
        </span>
        <span className="font-serif text-lg text-neutral-300 capitalize">
          {lead.intent} Side
        </span>
      </div>
    </div>
  );
}
