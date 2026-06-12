"use client";

/**
 * Owns "which of the player's cocks is the currently-active one" - the cock
 * the GameShell renders in the main scene + the CockCard.
 *
 * Rules:
 *   - If user has 0 cocks: active = null (shell shows the "hatch your first" CTA)
 *   - If user has cocks and a previous selection in localStorage: prefer that
 *     IF it's still owned by them (could have been burned in battle)
 *   - Otherwise: default to the most recently minted (highest token id they own)
 *
 * Picking by recency rewards exploration ("the new one is exciting") and
 * naturally handles burns (your dead cock isn't picked because you don't own it).
 *
 * NOTE: CryptoCocksNFT is plain ERC721 (no Enumerable extension), so we delegate
 * the ownership scan to useMyTokenIds() which scans ownerOf(0..MAX_TOKEN_ID) via
 * multicall. Reusing that hook means we share its cache with /club + /cock/[id].
 */
import { useEffect, useState } from "react";
import { useAccount, usePublicClient } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { CONTRACT_ADDRESSES } from "@/config/contracts";
import { useMyTokenIds } from "./useMyTokenIds";

const LS_KEY = "cryptococks:activeCockId";

export interface ActiveCockData {
  tokenId: bigint;
  seed: string;
  level: number;
  lockedEth: bigint;
  mood: number;
  energy: number;
  grit: number;
  inBattle: boolean;
  name?: string;
  alignment?: number;
}

export function useActiveCock() {
  const { isConnected } = useAccount();
  const publicClient = usePublicClient();
  const [activeId, setActiveIdState] = useState<bigint | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate from localStorage (client-only, post-mount)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = window.localStorage.getItem(LS_KEY);
    if (raw) {
      try { setActiveIdState(BigInt(raw)); } catch { /* ignore */ }
    }
    setHydrated(true);
  }, []);

  // Delegate ownership scan to the shared hook. ERC721 here isn't Enumerable
  // so we can't use tokenOfOwnerByIndex; useMyTokenIds scans ownerOf instead.
  const { tokenIds: ownedIds, isLoading: ownedLoading } = useMyTokenIds();

  // Auto-pick active id when ownership changes
  useEffect(() => {
    if (!hydrated || ownedLoading) return;
    if (ownedIds.length === 0) {
      if (activeId !== null) {
        setActiveIdState(null);
        if (typeof window !== "undefined") window.localStorage.removeItem(LS_KEY);
      }
      return;
    }
    const stillOwned = activeId !== null && ownedIds.some((id) => id === activeId);
    if (stillOwned) return;
    // Pick highest token id (most recently minted)
    const newest = ownedIds.reduce((max, id) => (id > max ? id : max), ownedIds[0]);
    setActiveIdState(newest);
    if (typeof window !== "undefined") {
      const cur = window.localStorage.getItem(LS_KEY);
      if (cur !== newest.toString()) window.localStorage.setItem(LS_KEY, newest.toString());
    }
  }, [hydrated, ownedIds, ownedLoading, activeId]);

  /** Programmatically set active cock (used by Vault tap-to-select). Idempotent. */
  const setActive = (id: bigint) => {
    setActiveIdState((prev) => (prev === id ? prev : id));
    if (typeof window !== "undefined") {
      const cur = window.localStorage.getItem(LS_KEY);
      if (cur !== id.toString()) window.localStorage.setItem(LS_KEY, id.toString());
    }
  };

  // Fetch the active cock's full data. Refetch is set high - care actions
  // mutate stats and we want the bar to update within ~30s. The window-focus
  // refetch (default true) covers the case where the user comes back to the tab.
  const { data: cock, isFetching: cockFetching } = useQuery({
    queryKey: ["activeCockData", publicClient?.chain?.id ?? 0, activeId?.toString() ?? ""],
    queryFn: async (): Promise<ActiveCockData | null> => {
      if (!publicClient || activeId === null) return null;
      const calls = [
        { address: CONTRACT_ADDRESSES.NFT, abi: COCK_DATA_ABI, functionName: "cocks" as const, args: [activeId] as const },
        { address: CONTRACT_ADDRESSES.NFT, abi: COCK_DATA_ABI, functionName: "cockNames" as const, args: [activeId] as const },
        { address: CONTRACT_ADDRESSES.NFT, abi: COCK_DATA_ABI, functionName: "alignment" as const, args: [activeId] as const },
      ];
      const res = await publicClient.multicall({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        contracts: calls as any,
        allowFailure: true,
      });
      const r0 = res[0];
      const r1 = res[1];
      const r2 = res[2];
      if (!r0 || r0.status !== "success") return null;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const c = r0.result as any;
      const name = r1 && r1.status === "success" ? String(r1.result) : undefined;
      const alignment = r2 && r2.status === "success" ? Number(r2.result) : undefined;
      return {
        tokenId: activeId,
        lockedEth: c.lockedEth ?? c[0],
        seed: c.seed ?? c[1],
        level: Number(c.level ?? c[2]),
        inBattle: Boolean(c.inBattle ?? c[3]),
        mood: Number(c.mood ?? c[4]),
        energy: Number(c.energy ?? c[5]),
        grit: Number(c.grit ?? c[6]),
        name: name || undefined,
        alignment,
      };
    },
    enabled: Boolean(publicClient && activeId !== null),
    // SOURCE OF TRUTH = the contract. mood/energy/grit/inBattle can change
    // outside our control (care actions, arena starts/ends). We accept the
    // localStorage cache for INSTANT first paint but mark it stale-on-arrival
    // so the next render refetches in the background and replaces with
    // fresh contract state.
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  // Three meaningful loading-state distinctions for the UI:
  //   - "disconnected": no wallet → show "connect to play"
  //   - "loading": wallet connected, scanning IDs OR fetching active cock data
  //                AND we don't have stale data to show → show skeleton
  //   - "empty": wallet connected, scan complete, no cocks owned → "hatch one"
  //   - "ready": cock loaded (possibly stale; window-focus refresh handles it)
  const status: "disconnected" | "loading" | "empty" | "ready" =
    !isConnected ? "disconnected"
    : cock ? "ready"
    : (ownedLoading || cockFetching || (!hydrated)) ? "loading"
    : ownedIds.length === 0 ? "empty"
    : "loading"; // owned but cock data still resolving

  return {
    activeId,
    cock: cock ?? null,
    ownedIds,
    setActive,
    /** Coarse-grained UI state - pick the right empty/loading visual. */
    status,
    /** True when wallet is connected and the user has at least one cock. */
    hasAny: ownedIds.length > 0,
    /** True when wallet is connected (for view-only fallback decisions). */
    isConnected,
  };
}

const COCK_DATA_ABI = [
  {
    type: "function", name: "cocks", stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [
      { name: "lockedEth", type: "uint256" },
      { name: "seed", type: "string" },
      { name: "level", type: "uint16" },
      { name: "inBattle", type: "bool" },
      { name: "mood", type: "uint8" },
      { name: "energy", type: "uint8" },
      { name: "grit", type: "uint8" },
    ],
  },
  {
    type: "function", name: "cockNames", stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ type: "string" }],
  },
  {
    type: "function", name: "alignment", stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ type: "uint8" }],
  },
] as const;
