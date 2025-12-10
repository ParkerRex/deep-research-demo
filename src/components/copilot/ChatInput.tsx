import type React from "react";
import { SendIcon } from "../Icons";

interface ChatInputProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  isLoading: boolean;
}

export function ChatInput({
  value,
  onChange,
  onSend,
  isLoading,
}: ChatInputProps) {
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  };

  return (
    <div className="p-3 bg-neutral-950 border-t border-neutral-800">
      <div className="relative">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask Copilot..."
          className="w-full bg-neutral-900 text-neutral-200 text-xs py-3 pl-4 pr-10 rounded border border-neutral-800 focus:outline-none focus:border-neutral-600 transition-all placeholder-neutral-500"
        />
        <button
          type="button"
          onClick={onSend}
          disabled={isLoading || !value.trim()}
          className="absolute right-2 top-2 p-1.5 text-neutral-500 hover:text-white transition-colors disabled:opacity-30 rounded hover:bg-neutral-800"
        >
          <SendIcon className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
