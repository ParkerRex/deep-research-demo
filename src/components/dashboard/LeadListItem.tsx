import type { Buyer } from "@/types";

interface LeadListItemProps {
  lead: Buyer;
  isSelected: boolean;
  isCollapsed: boolean;
  onSelect: () => void;
}

export function LeadListItem({
  lead,
  isSelected,
  isCollapsed,
  onSelect,
}: LeadListItemProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`
        w-full text-left group border-b border-neutral-900/50 cursor-pointer transition-all duration-300
        ${isSelected ? "bg-neutral-900" : "hover:bg-neutral-900/30"}
        ${isCollapsed ? "px-2 py-5 flex flex-col items-center" : "px-6 py-5"}
      `}
    >
      {isCollapsed ? (
        <div className="w-8 h-8 bg-neutral-800 rounded-full flex items-center justify-center text-xs text-neutral-400 font-serif">
          {lead.firstName[0]}
        </div>
      ) : (
        <div className="flex justify-between items-start">
          <div>
            <h3
              className={`font-serif text-lg leading-none mb-2 ${isSelected ? "text-white" : "text-neutral-400 group-hover:text-neutral-200"}`}
            >
              {lead.firstName} {lead.lastName}
            </h3>
            <div className="flex items-center gap-2">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  lead.status === "qualified"
                    ? "bg-white"
                    : lead.status === "lead"
                      ? "bg-neutral-400"
                      : "bg-neutral-600"
                }`}
              />
              <span className="text-[10px] uppercase tracking-widest text-neutral-500">
                {lead.status}
              </span>
            </div>
          </div>
          <div className="text-right">
            <span
              className={`text-[9px] border px-1.5 py-0.5 uppercase tracking-wider ${
                lead.intent === "buy"
                  ? "border-neutral-700 text-neutral-300"
                  : "border-neutral-800 text-neutral-500"
              }`}
            >
              {lead.intent}
            </span>
          </div>
        </div>
      )}
    </button>
  );
}
