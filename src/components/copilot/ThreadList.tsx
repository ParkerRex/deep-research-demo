import type { Thread } from "@/types";
import { PlusIcon, SparklesIcon, TerminalIcon } from "../Icons";

interface ThreadListProps {
  threads: Thread[];
  activeThreadId: string | null;
  onSelectThread: (id: string) => void;
  onCreateThread: () => void;
}

export function ThreadList({
  threads,
  activeThreadId,
  onSelectThread,
  onCreateThread,
}: ThreadListProps) {
  const visibleThreads = threads.map((t) =>
    t.title === "Profile Enrichment"
      ? { ...t, title: "Profile updates", type: "enrichment" as const }
      : t,
  );

  return (
    <div className="absolute top-20 left-0 w-full h-[calc(100%-5rem)] bg-neutral-950/95 backdrop-blur-xl z-30 p-4 overflow-y-auto animate-fade-in border-r border-neutral-900">
      <div className="flex justify-between items-center mb-6">
        <span className="text-xs font-bold uppercase text-neutral-500 tracking-widest">
          Active Threads
        </span>
        <button
          type="button"
          onClick={onCreateThread}
          className="text-neutral-400 hover:text-white"
        >
          <PlusIcon className="w-4 h-4" />
        </button>
      </div>
      <div className="space-y-2">
        {visibleThreads.map((t) => (
          <button
            type="button"
            key={t.id}
            onClick={() => onSelectThread(t.id)}
            className={`w-full text-left p-3 rounded-sm border transition-all ${activeThreadId === t.id ? "border-neutral-700 bg-neutral-900 text-white" : "border-transparent text-neutral-500 hover:bg-neutral-900 hover:text-neutral-300"}`}
          >
            <div className="flex items-center gap-2 mb-1">
              {t.type === "research" ? (
                <TerminalIcon className="w-3 h-3" />
              ) : (
                <SparklesIcon className="w-3 h-3" />
              )}
              <span className="text-xs font-medium">{t.title}</span>
            </div>
            <p className="text-[10px] text-neutral-600 truncate">
              {t.messages
                .slice()
                .reverse()
                .find((m) => m.role !== "system")?.text || "No messages"}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
