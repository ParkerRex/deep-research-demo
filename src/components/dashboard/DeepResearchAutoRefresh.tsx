"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { refreshDeepResearch } from "@/actions/deep-research";

const STOP_STATUSES = new Set([
  "missing_buyer",
  "missing_thread",
  "missing_interaction_id",
]);

export type DeepResearchAutoRefreshState = {
  isRefreshing: boolean;
  error: string | null;
  stopped: boolean;
};

type RefreshResult =
  | { ok: true; status: string }
  | { ok: false; status: string; message?: string };

export function DeepResearchAutoRefresh(props: {
  leadId: string;
  enabled: boolean;
  intervalMs?: number;
  onStateChange?: (state: DeepResearchAutoRefreshState) => void;
}) {
  const router = useRouter();
  const intervalMs = props.intervalMs ?? 10_000;

  const stateRef = useRef<DeepResearchAutoRefreshState>({
    isRefreshing: false,
    error: null,
    stopped: false,
  });

  const inFlightRef = useRef(false);
  const onStateChangeRef = useRef(props.onStateChange);
  onStateChangeRef.current = props.onStateChange;

  const emit = useCallback((next: DeepResearchAutoRefreshState) => {
    stateRef.current = next;
    onStateChangeRef.current?.(next);
  }, []);

  const runRefresh = useCallback(async () => {
    if (!props.enabled) return;
    if (stateRef.current.stopped) return;
    if (inFlightRef.current) return;

    inFlightRef.current = true;
    emit({ ...stateRef.current, isRefreshing: true });

    try {
      const result = (await refreshDeepResearch(props.leadId)) as RefreshResult;

      if (result.ok) {
        emit({ isRefreshing: false, error: null, stopped: false });
        router.refresh();
      } else {
        const message =
          typeof result.message === "string"
            ? result.message
            : `Refresh failed: ${result.status}`;

        const shouldStop = STOP_STATUSES.has(result.status);
        emit({ isRefreshing: false, error: message, stopped: shouldStop });
        if (!shouldStop) router.refresh();
      }
    } catch (err) {
      emit({
        isRefreshing: false,
        error:
          err instanceof Error ? err.message : "Refresh failed (unknown error)",
        stopped: false,
      });
    } finally {
      inFlightRef.current = false;
    }
  }, [emit, props.enabled, props.leadId, router]);

  useEffect(() => {
    if (!props.enabled) return;

    let cancelled = false;

    void runRefresh();
    const interval = setInterval(() => {
      if (cancelled) return;
      void runRefresh();
    }, intervalMs);

    const handleFocus = () => {
      if (cancelled) return;
      void runRefresh();
    };

    const handleVisibility = () => {
      if (cancelled) return;
      if (document.visibilityState === "visible") void runRefresh();
    };

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [props.enabled, intervalMs, runRefresh]);

  return null;
}
