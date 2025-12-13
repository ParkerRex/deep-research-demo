"use client";

import { useState } from "react";
import type { Buyer } from "@/types";
import { MenuIcon, PlusIcon, SearchIcon } from "../Icons";
import { AddContactModal } from "./AddContactModal";
import { LeadListItem } from "./LeadListItem";

interface SidebarProps {
  leads: Buyer[];
  selectedLeadId: string | null;
  onSelectLead: (id: string) => void;
  isOpen: boolean;
  onToggle: () => void;
}

export function Sidebar({
  leads,
  selectedLeadId,
  onSelectLead,
  isOpen,
  onToggle,
}: SidebarProps) {
  const [addContactOpen, setAddContactOpen] = useState(false);

  return (
    <div
      className={`
        ${isOpen ? "w-80" : "w-20"}
        transition-all duration-500 ease-in-out border-r border-neutral-900 bg-black flex flex-col z-20
      `}
    >
      <div className="p-6 border-b border-neutral-900 flex items-center justify-between h-20">
        {isOpen ? (
          <div className="flex flex-col">
            <h1 className="font-serif text-2xl text-white tracking-tight">
              AURA
            </h1>
            <span className="text-[10px] text-neutral-600 uppercase tracking-[0.2em]">
              Client Dashboard
            </span>
          </div>
        ) : (
          <div className="w-full flex justify-center">
            <div className="font-serif font-bold text-xl">A</div>
          </div>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAddContactOpen(true)}
            className="text-neutral-600 hover:text-white transition-colors border border-neutral-900 hover:border-neutral-700 rounded-sm px-2 py-2"
            aria-label="Add contact"
          >
            <PlusIcon className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onToggle}
            className="text-neutral-600 hover:text-white transition-colors"
            aria-label={isOpen ? "Collapse sidebar" : "Expand sidebar"}
          >
            <MenuIcon className="w-5 h-5" />
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="px-6 py-4 border-b border-neutral-900">
          <div className="relative">
            <SearchIcon className="absolute left-3 top-2.5 w-4 h-4 text-neutral-600" />
            <input
              type="text"
              placeholder="Search clients..."
              className="w-full bg-neutral-900/50 border border-neutral-800 rounded text-xs py-2.5 pl-9 pr-4 text-neutral-300 focus:outline-none focus:border-neutral-700 transition-all placeholder-neutral-600"
            />
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {leads.map((lead) => (
          <LeadListItem
            key={lead.id}
            lead={lead}
            isSelected={selectedLeadId === lead.id}
            isCollapsed={!isOpen}
            onSelect={() => onSelectLead(lead.id)}
          />
        ))}
      </div>

      <AddContactModal
        open={addContactOpen}
        onClose={() => setAddContactOpen(false)}
      />
    </div>
  );
}
