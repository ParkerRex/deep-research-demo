"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { chatWithCopilot } from "@/actions/copilot";
import type { Buyer, ChatMessage, Thread } from "@/types";
import { ChatInput } from "./copilot/ChatInput";
import { ChatView } from "./copilot/ChatView";
import { CopilotHeader } from "./copilot/CopilotHeader";
import { EnrichmentView } from "./copilot/EnrichmentView";
import { ResearchView } from "./copilot/ResearchView";

interface CopilotProps {
  currentLead?: Buyer;
  onUpdateThreads?: (leadId: string, threads: Thread[]) => void;
}

export default function Copilot({
  currentLead,
  onUpdateThreads,
}: CopilotProps) {
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Get threads from currentLead (source of truth is parent)
  const allThreads = currentLead?.threads || [];
  const visibleThreads = useMemo(() => {
    if (!currentLead) return [];

    const existingEnrichment =
      allThreads.find(
        (t) => t.type === "enrichment" || t.title === "Profile Enrichment",
      ) ?? null;

    const syntheticEnrichment: Thread = {
      id: `th-enrichment-${currentLead.id}`,
      title: "Profile updates",
      type: "enrichment",
      messages: [],
    };

    const base = [...allThreads];
    const enrichmentThread =
      existingEnrichment ??
      (currentLead.enrichmentStatus &&
      currentLead.enrichmentStatus !== "idle" &&
      currentLead.enrichmentStatus !== "applied"
        ? syntheticEnrichment
        : null);

    if (enrichmentThread && !base.some((t) => t.id === enrichmentThread.id)) {
      base.push(enrichmentThread);
    }

    return base.map((t) =>
      t.title === "Profile Enrichment"
        ? { ...t, title: "Profile updates", type: "enrichment" as const }
        : t,
    );
  }, [allThreads, currentLead]);

  const activeThread = useMemo(
    () => visibleThreads.find((t) => t.id === activeThreadId),
    [activeThreadId, visibleThreads],
  );

  useEffect(() => {
    if (currentLead) {
      if (
        !activeThreadId ||
        !visibleThreads.find((t) => t.id === activeThreadId)
      ) {
        const researchThread = visibleThreads.find(
          (t) => t.type === "research",
        );
        const defaultChat = visibleThreads.find((t) => t.type === "chat");
        const enrichment = visibleThreads.find((t) => t.type === "enrichment");

        if (
          (currentLead.enrichmentStatus === "running" ||
            currentLead.enrichmentStatus === "needs_confirmation") &&
          enrichment
        ) {
          setActiveThreadId(enrichment.id);
        } else if (
          currentLead.firstName === "Researching..." &&
          researchThread
        ) {
          setActiveThreadId(researchThread.id);
        } else if (defaultChat) {
          setActiveThreadId(defaultChat.id);
        } else if (visibleThreads.length > 0) {
          setActiveThreadId(visibleThreads[0].id);
        }
      }
    } else {
      setActiveThreadId(null);
    }
  }, [currentLead, activeThreadId, visibleThreads]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: Scroll needs to trigger on these updates
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeThread, currentLead, isLoading]);

  const createNewThread = () => {
    if (!currentLead || !onUpdateThreads) return;

    const chatCount = allThreads.filter((t) => t.type === "chat").length;
    const newThread: Thread = {
      id: `th-${Date.now()}`,
      title: `Chat ${chatCount + 1}`,
      type: "chat",
      messages: [],
    };

    const updatedThreads = [...allThreads, newThread];
    onUpdateThreads(currentLead.id, updatedThreads);
    setActiveThreadId(newThread.id);
  };

  const appendMessageToThread = (threadId: string, msg: ChatMessage) => {
    if (!currentLead || !onUpdateThreads) return;
    const updatedThreads = (() => {
      const existing = allThreads.find((t) => t.id === threadId);
      if (!existing) {
        // Create the thread locally (useful for enrichment pseudo-thread).
        const created: Thread = {
          id: threadId,
          title: "Profile updates",
          type: "enrichment",
          messages: [msg],
        };
        return [...allThreads, created];
      }
      return allThreads.map((t) =>
        t.id === threadId ? { ...t, messages: [...t.messages, msg] } : t,
      );
    })();
    onUpdateThreads(currentLead.id, updatedThreads);
  };

  const handleSelectThread = (id: string) => {
    setActiveThreadId(id);
  };

  const handleSend = async () => {
    if (
      !input.trim() ||
      isLoading ||
      !activeThread ||
      !currentLead ||
      !onUpdateThreads
    )
      return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: "user",
      text: input,
      timestamp: new Date(),
    };

    // Update threads with user message
    const updatedThreads = allThreads.map((t) => {
      if (t.id === activeThreadId) {
        return { ...t, messages: [...t.messages, userMsg] };
      }
      return t;
    });
    onUpdateThreads(currentLead.id, updatedThreads);
    setInput("");
    setIsLoading(true);

    try {
      const history = activeThread.messages.map((m) => ({
        role: m.role,
        text: m.text,
      }));
      history.push({ role: "user", text: userMsg.text });

      const responseText = await chatWithCopilot(history, currentLead);

      const botMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: "model",
        text: responseText,
        timestamp: new Date(),
      };

      // Update threads with bot response
      // Important: build on the already-updated threads array so we don't
      // re-add userMsg if props update between these two writes.
      const threadsWithResponse = updatedThreads.map((t) => {
        if (t.id === activeThreadId) {
          return { ...t, messages: [...t.messages, botMsg] };
        }
        return t;
      });
      onUpdateThreads(currentLead.id, threadsWithResponse);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  if (!currentLead) {
    return (
      <div className="w-[340px] border-l border-neutral-800 bg-neutral-950 flex items-center justify-center text-neutral-600 text-xs uppercase tracking-widest">
        Select a lead
      </div>
    );
  }

  return (
    <div className="w-[340px] border-l border-neutral-800 bg-neutral-950 flex flex-col h-full">
      <CopilotHeader
        threads={visibleThreads}
        activeThreadId={activeThreadId}
        onSelectThread={handleSelectThread}
        onCreateThread={createNewThread}
      />

      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
        {activeThread?.type === "research" ? (
          <ResearchView lead={currentLead} />
        ) : activeThread?.type === "enrichment" ? (
          <>
            <ChatView
              messages={activeThread?.messages || []}
              isLoading={false}
            />
            <EnrichmentView
              lead={currentLead}
              thread={activeThread}
              onAppendMessage={(m) => {
                const msg: ChatMessage = {
                  id: `msg-${Date.now()}`,
                  role: m.role,
                  text: m.text,
                  timestamp: new Date(),
                };
                appendMessageToThread(activeThread.id, msg);
              }}
            />
          </>
        ) : (
          <ChatView
            messages={activeThread?.messages || []}
            isLoading={isLoading}
          />
        )}
        <div ref={messagesEndRef} />
      </div>

      {activeThread?.type !== "research" &&
        activeThread?.type !== "enrichment" && (
          <ChatInput
            value={input}
            onChange={setInput}
            onSend={handleSend}
            isLoading={isLoading}
          />
        )}
    </div>
  );
}
