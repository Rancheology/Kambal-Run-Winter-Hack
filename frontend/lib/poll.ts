"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

// Time of the last successful poll on this page, for the header's "updated Xs ago".
let lastOk: number | null = null;
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => (listeners.add(cb), () => void listeners.delete(cb));
export const useLastOk = () => useSyncExternalStore(subscribe, () => lastOk, () => null);

// Last good result per key: a revisited page shows it at once while the refetch runs.
const cache = new Map<string, unknown>();

export function usePoll<T>(fetcher: () => Promise<T>, intervalMs = 5000, key?: string) {
  const [data, setData] = useState<T | null>(() => (key ? ((cache.get(key) as T | undefined) ?? null) : null));
  const [error, setError] = useState<unknown>(null);
  const gen = useRef(0); // bumped by mutate: a GET that started before it is stale
  const ref = useRef(fetcher);
  useEffect(() => {
    ref.current = fetcher;
  });

  const refresh = useCallback(async () => {
    try {
      const g = gen.current;
      const next = await ref.current();
      if (g !== gen.current) return;
      if (key) cache.set(key, next);
      setData(next);
      setError(null);
      lastOk = Date.now();
      listeners.forEach((l) => l());
    } catch (e) {
      setError(e);
    }
  }, [key]);

  // Show a POST response now; the next poll still confirms it.
  const mutate = useCallback(
    (next: T) => {
      gen.current++;
      if (key) cache.set(key, next);
      setData(next);
    },
    [key],
  );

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

  return { data, error, refresh, mutate };
}
