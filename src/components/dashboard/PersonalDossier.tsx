import type { Buyer } from "@/types";
import { UsersIcon } from "../Icons";

interface PersonalDossierProps {
  lead: Buyer;
}

export function PersonalDossier({ lead }: PersonalDossierProps) {
  return (
    <div className="border border-neutral-800 p-6 rounded-sm bg-black/20">
      <div className="flex items-center gap-2 mb-6 text-neutral-500">
        <UsersIcon className="w-4 h-4" />
        <span className="text-xs font-bold uppercase tracking-widest">
          Personal
        </span>
      </div>
      <div className="space-y-4">
        <div className="flex justify-between py-2 border-b border-neutral-800/50">
          <span className="text-sm text-neutral-500">Occupation</span>
          <span className="text-sm text-neutral-200 text-right">
            {lead.jobTitle} at {lead.placeOfWork}
          </span>
        </div>
        <div className="flex justify-between py-2 border-b border-neutral-800/50">
          <span className="text-sm text-neutral-500">Family</span>
          <span className="text-sm text-neutral-200 text-right">
            {lead.marriageStatus ? "Married" : "Single"}
            {lead.spouseName && ` to ${lead.spouseName}`}
            {lead.kids.length > 0 && `, ${lead.kids.length} children`}
          </span>
        </div>
        <div className="flex justify-between py-2 border-b border-neutral-800/50">
          <span className="text-sm text-neutral-500">Residence</span>
          <span className="text-sm text-neutral-200 text-right">
            {lead.currentProperties[0]?.address || "N/A"}
          </span>
        </div>
      </div>
    </div>
  );
}
