import type { Buyer } from "@/types";
import { CheckCircleIcon } from "../Icons";

interface AssetsSignalsProps {
  assets: Buyer["assets"];
  social: Buyer["social"];
}

export function AssetsSignals({ assets, social }: AssetsSignalsProps) {
  return (
    <div className="border border-neutral-800 p-6 rounded-sm bg-black/20">
      <div className="flex items-center gap-2 mb-6 text-neutral-500">
        <CheckCircleIcon className="w-4 h-4" />
        <span className="text-xs font-bold uppercase tracking-widest">
          Assets & Signals
        </span>
      </div>
      <div className="space-y-4">
        <div className="flex justify-between py-2 border-b border-neutral-800/50">
          <span className="text-sm text-neutral-500">Vehicles</span>
          <span className="text-sm text-neutral-200 text-right">
            {assets.vehicles?.join(", ") || "Unknown"}
          </span>
        </div>
        <div className="mt-4">
          <span className="text-xs text-neutral-500 block mb-2">
            Recent Activity
          </span>
          {social.posts.slice(0, 2).map((post) => (
            <div
              key={`${post.platform}-${post.date}-${post.content}`}
              className="mb-3 pl-3 border-l-2 border-neutral-800"
            >
              <p className="text-xs text-neutral-400 italic">
                "{post.content}"
              </p>
              <div className="mt-1 flex gap-2">
                <span className="text-[9px] uppercase text-neutral-600">
                  {post.platform}
                </span>
                <span className="text-[9px] text-neutral-600">{post.date}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
