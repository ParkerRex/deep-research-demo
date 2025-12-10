import type { ChatMessage } from "@/types";
import { SparklesIcon } from "../Icons";

interface ChatViewProps {
  messages: ChatMessage[];
  isLoading: boolean;
}

export function ChatView({ messages, isLoading }: ChatViewProps) {
  return (
    <div className="space-y-6">
      {messages.length === 0 && (
        <div className="text-center mt-10 opacity-50">
          <SparklesIcon className="w-8 h-8 text-neutral-700 mx-auto mb-4" />
          <p className="text-xs text-neutral-500 uppercase tracking-widest">
            Aura Intelligence Ready
          </p>
        </div>
      )}
      {messages.map((msg) => (
        <div
          key={msg.id}
          className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
        >
          <div
            className={`max-w-[90%] p-4 text-xs leading-relaxed border ${
              msg.role === "user"
                ? "bg-neutral-900 border-neutral-800 text-neutral-200"
                : "bg-transparent border-transparent text-neutral-400"
            }`}
          >
            {msg.text}
          </div>
          <span className="text-[9px] text-neutral-700 mt-1 mx-1 font-mono">
            {new Date(msg.timestamp).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </div>
      ))}
      {isLoading && (
        <div className="flex items-center gap-1 pl-4">
          <div className="w-1 h-1 bg-neutral-500 rounded-full animate-bounce" />
          <div className="w-1 h-1 bg-neutral-500 rounded-full animate-bounce delay-75" />
          <div className="w-1 h-1 bg-neutral-500 rounded-full animate-bounce delay-150" />
        </div>
      )}
    </div>
  );
}
