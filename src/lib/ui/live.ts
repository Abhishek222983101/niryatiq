"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { NqError } from "./nq";

const registry = new Map<string, Set<() => Promise<void>>>();
/** Refresh every live read whose key starts with `prefix` (after a write, so lists do not wait for the next poll). */
export function invalidate(prefix: string) {
  for (const [k, set] of registry) if (k.startsWith(prefix)) set.forEach((fn) => void fn());
}

export type Live<T> = {
  data: T | undefined; error: NqError | undefined; loading: boolean; stale: boolean; updatedAt: number | null;
  refresh: () => Promise<void>; mutate: (next: T | ((cur: T | undefined) => T | undefined)) => void;
};

/**
 * Polls a read. Keeps the last good value on error (the screen shows "stale", never zero), pauses in hidden tabs,
 * refreshes on focus, and slows down when the endpoint is not built yet (D-F25). `key` null = idle.
 */
export function useLive<T>(key: string | null, fetcher: () => Promise<T>, every = 15000): Live<T> {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<NqError>();
  const [loading, setLoading] = useState(key !== null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const fetchRef = useRef(fetcher);
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const keyRef = useRef(key);
  const errRef = useRef<NqError | undefined>(undefined);
  useEffect(() => { fetchRef.current = fetcher; });
  useEffect(() => { errRef.current = error; });

  const run = useCallback(async () => {
    if (keyRef.current === null) return;
    const mine = ++seq.current;
    try {
      const d = await fetchRef.current();
      if (mine !== seq.current) return;
      setData(d); setError(undefined); setUpdatedAt(Date.now());
    } catch (e) {
      if (mine !== seq.current) return;
      setError(e instanceof NqError ? e : new NqError("E_UNKNOWN", String(e)));
    } finally { if (mine === seq.current) setLoading(false); }
  }, []);

  useEffect(() => {
    keyRef.current = key;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset when the key changes
    setData(undefined); setError(undefined); setLoading(key !== null); setUpdatedAt(null);
    if (key === null) return;
    let stopped = false;
    const set = registry.get(key) ?? new Set();
    set.add(run); registry.set(key, set);
    const loop = async () => {
      if (stopped) return;
      if (!document.hidden) await run();
      if (stopped) return;
      // an endpoint that is not built yet answers 501 every time: ask less often (D-F25)
      timer.current = setTimeout(loop, errRef.current?.notBuilt ? Math.max(every, 30000) : every);
    };
    loop();
    const onVis = () => { if (!document.hidden) { clearTimeout(timer.current); loop(); } };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("focus", onVis);
    const seqRef = seq;
    return () => { stopped = true; set.delete(run); if (!set.size) registry.delete(key); clearTimeout(timer.current); seqRef.current++; document.removeEventListener("visibilitychange", onVis); window.removeEventListener("focus", onVis); };
  }, [key, every, run]);

  const mutate = useCallback((next: T | ((cur: T | undefined) => T | undefined)) => {
    seq.current++; // a read that started before this local change must not overwrite it when it lands
    setData((cur) => (typeof next === "function" ? (next as (c: T | undefined) => T | undefined)(cur) : next));
  }, []);

  return { data, error, loading: loading && data === undefined, stale: !!error && data !== undefined, updatedAt, refresh: run, mutate };
}

/** Re-render every `ms` so "3 s ago" and countdowns stay true without refetching. */
export function useTick(ms = 1000) {
  const [t, setT] = useState(0);
  useEffect(() => { const i = setInterval(() => setT((x) => x + 1), ms); return () => clearInterval(i); }, [ms]);
  return t;
}

/** `prefers-reduced-motion` as a hook (components also rely on the global CSS kill switch). */
export function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once after mount
    setR(m.matches);
    const on = () => setR(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return r;
}

/** A CSS media query as state. The server snapshot is `false`, so the narrow layout renders first and widens after hydration. */
export function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia(query); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
