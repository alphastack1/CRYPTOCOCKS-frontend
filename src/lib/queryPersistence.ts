/**
 * Lightweight React Query → localStorage persistence.
 *
 * IMPORTANT: this layer is ONLY for first-paint speed. The on-chain
 * contract is always the source of truth. Every persisted query also has
 * `staleTime: 0` + `refetchOnMount: "always"` configured, so on mount we:
 *   1. Show the cached (potentially stale) value INSTANTLY
 *   2. Immediately kick a background refetch
 *   3. Replace the UI with fresh contract state when it lands
 * Never use a persisted value as the source of truth for anything mutable.
 *
 * Why bespoke instead of @tanstack/query-async-storage-persister:
 *   1. Selective - we only persist a whitelist of read queries.
 *   2. BigInt-aware - tokenIds and lockedEth are bigints.
 *   3. Zero new deps - keeps the bundle small.
 *
 * Each entry stores `{ ts, data }`. Entries older than TTL_MS are discarded
 * on read so a stale "no fighter" state from a week ago can't override a
 * fresh wallet's load.
 */
import type { QueryClient, QueryKey } from "@tanstack/react-query";

/** localStorage key prefix so we can list our entries without collisions. */
const KEY_PREFIX = "ccq:";

/** Entries older than this are discarded on read. 24 hours is a generous
 *  ceiling - by then the user has almost certainly refreshed at least once
 *  and the cache has been replaced with fresh contract reads. Anything older
 *  is treated as "haven't visited in a while, do a clean load". */
const TTL_MS = 24 * 60 * 60 * 1000;

/** Query keys we choose to persist. Anything else stays in memory only.
 *  Comparison is "startsWith" on the JSON-stringified key, so e.g. the
 *  literal "myTokenIds" matches all queryKey arrays that start with that. */
const PERSISTED_KEY_PREFIXES = [
  '["myTokenIds"',
  '["activeCockData"',
  '["careActions"',
  '["careHub"',
  '["cockHub"',
  '["myCockIds"',
  '["leaderboard"',
];

function shouldPersist(key: QueryKey): boolean {
  const s = JSON.stringify(key);
  return PERSISTED_KEY_PREFIXES.some((p) => s.startsWith(p));
}

// ── BigInt-aware JSON ─────────────────────────────────────────────────────

const BIGINT_TAG = "__bigint__:";

function replacer(_k: string, v: unknown): unknown {
  if (typeof v === "bigint") return `${BIGINT_TAG}${v.toString()}`;
  return v;
}

function reviver(_k: string, v: unknown): unknown {
  if (typeof v === "string" && v.startsWith(BIGINT_TAG)) {
    try { return BigInt(v.slice(BIGINT_TAG.length)); } catch { return v; }
  }
  return v;
}

// ── Public API ────────────────────────────────────────────────────────────

interface PersistedEntry {
  ts: number;
  key: QueryKey;
  data: unknown;
}

/** Read every persisted entry from localStorage and seed the query cache. */
export function hydrateQueryClient(queryClient: QueryClient): void {
  if (typeof window === "undefined") return;
  const now = Date.now();
  for (let i = 0; i < window.localStorage.length; i++) {
    const k = window.localStorage.key(i);
    if (!k || !k.startsWith(KEY_PREFIX)) continue;
    const raw = window.localStorage.getItem(k);
    if (!raw) continue;
    try {
      const entry = JSON.parse(raw, reviver) as PersistedEntry;
      if (!entry.ts || now - entry.ts > TTL_MS) {
        window.localStorage.removeItem(k);
        continue;
      }
      queryClient.setQueryData(entry.key, entry.data);
    } catch {
      // Corrupted entry - drop it.
      window.localStorage.removeItem(k);
    }
  }
}

/** Subscribe to the query cache. Persisted queries get their data written
 *  to localStorage on success. Returns an unsubscribe function. */
export function attachQueryPersistence(queryClient: QueryClient): () => void {
  if (typeof window === "undefined") return () => {};
  const cache = queryClient.getQueryCache();
  const unsub = cache.subscribe((event) => {
    if (event.type !== "updated") return;
    const q = event.query;
    if (q.state.status !== "success") return;
    if (!shouldPersist(q.queryKey)) return;
    const entry: PersistedEntry = {
      ts: Date.now(),
      key: q.queryKey,
      data: q.state.data,
    };
    try {
      const k = KEY_PREFIX + JSON.stringify(q.queryKey);
      window.localStorage.setItem(k, JSON.stringify(entry, replacer));
    } catch {
      // localStorage quota or serialization failure - silently ignore.
    }
  });
  return unsub;
}
