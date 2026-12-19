"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

// Time of the last successful poll on this page, for the header's "updated Xs ago".
let lastOk: number | null = null;
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => (listeners.add(cb), () => void listeners.delete(cb));
export const useLastOk = () => useSyncExternalStore(subscribe, () => lastOk, () => null);

export function usePoll<T>(fetcher: () => Promise<T>, intervalMs = 5000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const ref = useRef(fetcher);
  useEffect(() => {
    ref.current = fetcher;
  });

  const refresh = useCallback(async () => {
    try {
      setData(await ref.current());
      setError(null);
      lastOk = Date.now();
      listeners.forEach((l) => l());
    } catch (e) {
      setError(e);
    }
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      refresh();
      timer = setInterval(refresh, intervalMs);
    };
    const onVis = () => {
      clearInterval(timer);
      if (document.visibilityState === "visible") start();
    };
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [refresh, intervalMs]);

  return { data, error, refresh };
}
