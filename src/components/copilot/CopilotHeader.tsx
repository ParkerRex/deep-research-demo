import type { Thread } from "@/types";
import { PlusIcon } from "../Icons";

interface CopilotHeaderProps {
  threads: Thread[];
  activeThreadId: string | null;
  onSelectThread: (id: string) => void;
  onCreateThread: () => void;
}

export function CopilotHeader({
  threads,
  activeThreadId,
  onSelectThread,
  onCreateThread,
}: CopilotHeaderProps) {
  return (
    <div className="border-b border-neutral-800 bg-neutral-950">
      <div className="h-14 flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-neutral-400 animate-pulse" />
          <span className="font-mono text-xs text-neutral-400 uppercase tracking-wider">
            Copilot
          </span>
        </div>
        <button
          type="button"
          onClick={onCreateThread}
          className="p-1.5 rounded text-neutral-500 hover:text-neutral-200 hover:bg-neutral-800 transition-colors"
          title="New conversation"
        >
          <PlusIcon className="w-4 h-4" />
        </button>
      </div>

      {/* Thread Tabs */}
      <div className="flex overflow-x-auto px-2 pb-2 gap-1 custom-scrollbar">
        {threads.map((thread) => (
          <button
            type="button"
            key={thread.id}
            onClick={() => onSelectThread(thread.id)}
            className={`
              flex-shrink-0 px-3 py-1.5 rounded text-xs font-medium transition-all
              ${
                activeThreadId === thread.id
                  ? "bg-neutral-800 text-neutral-100 border border-neutral-700"
                  : "text-neutral-500 hover:text-neutral-300 hover:bg-neutral-900 border border-transparent"
              }
            `}
          >
            {thread.title}
          </button>
        ))}
        {threads.length === 0 && (
          <span className="text-xs text-neutral-600 px-2 py-1.5">
            No conversations
          </span>
        )}
      </div>
    </div>
  );
}
