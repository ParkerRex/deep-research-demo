import type { Buyer } from "@/types";
import { ClockIcon } from "../Icons";

interface TimelineProps {
  timeline: Buyer["timeline"];
}

const LISTING_ID_TO_ADDRESS: Record<string, string> = {
  l1: "100 Example Avenue, Demo Beach",
  l2: "200 Sample Boulevard, Demo Beach",
  l3: "300 Fictional Lane, Demo Beach",
};

function resolveTouchpointDescription(description: string) {
  const match = description.match(/\bInquired about listing\s+(l\d+)\b/i);
  if (!match) return description;
  const id = match[1]?.toLowerCase();
  if (!id) return description;
  const address = LISTING_ID_TO_ADDRESS[id];
  return address ? `Inquired about ${address}` : description;
}

export function Timeline({ timeline }: TimelineProps) {
  return (
    <div className="col-span-12 lg:col-span-4 bg-neutral-900/20 border border-neutral-800 p-6 rounded-sm flex flex-col">
      <div className="flex items-center gap-2 mb-6 text-neutral-500">
        <ClockIcon className="w-4 h-4" />
        <span className="text-xs font-bold uppercase tracking-widest">
          Touchpoints
        </span>
      </div>
      <div className="flex-1 overflow-y-auto space-y-6 pr-2 custom-scrollbar">
        {timeline.map((item, idx) => (
          <div key={item.id} className="flex gap-4">
            <div className="flex flex-col items-center">
              <div
                className={`w-2 h-2 rounded-full ${item.type === "cma" ? "bg-white" : item.type === "research" ? "bg-neutral-400" : "bg-neutral-600"}`}
              />
              {idx !== timeline.length - 1 && (
                <div className="w-px h-full bg-neutral-800 my-1" />
              )}
            </div>
            <div>
              <span className="text-[10px] font-mono text-neutral-500 block">
                {new Date(item.timestamp).toLocaleString([], {
                  month: "short",
                  day: "2-digit",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              <p className="text-sm text-neutral-300 mt-0.5">
                {resolveTouchpointDescription(item.description)}
              </p>
              <span className="text-[10px] uppercase tracking-wider text-neutral-600 font-medium">
                {item.type}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
