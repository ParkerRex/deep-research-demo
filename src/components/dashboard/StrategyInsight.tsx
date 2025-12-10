import type { Buyer } from "@/types";
import { BrainIcon, TargetIcon } from "../Icons";

interface StrategyInsightProps {
  strategy: Buyer["strategy"];
}

export function StrategyInsight({ strategy }: StrategyInsightProps) {
  return (
    <div className="col-span-12 lg:col-span-8 bg-neutral-100 text-black p-8 relative overflow-hidden rounded-sm group">
      <div className="absolute top-0 right-0 p-4 opacity-10">
        <TargetIcon className="w-32 h-32" />
      </div>
      <div className="relative z-10">
        <div className="flex items-center gap-2 mb-6 text-neutral-500">
          <BrainIcon className="w-4 h-4" />
          <span className="text-xs font-bold uppercase tracking-widest">
            Strategic Insight
          </span>
        </div>
        <div className="mb-8">
          <h3 className="text-3xl font-serif leading-tight mb-2">
            "{strategy.compliment}"
          </h3>
          <p className="text-neutral-600 font-serif italic text-lg">— Opener</p>
        </div>
        <div className="grid grid-cols-2 gap-8 border-t border-neutral-300 pt-6">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 block mb-2">
              Common Ground
            </span>
            <p className="text-sm leading-relaxed">{strategy.commonGround}</p>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-500 block mb-2">
              AI Suggestion
            </span>
            <p className="text-sm leading-relaxed">
              {strategy.suggestedApproach}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
