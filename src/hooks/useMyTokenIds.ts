"use client";

import { useAccount, usePublicClient } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { CONTRACT_ADDRESSES } from "@/config/contracts";
import { MAX_TOKEN_ID, QUERY_RETRY_COUNT, QUERY_RETRY_DELAY_MS } from "@/config/app-config";
import { NFT_READ_ABI } from "@/abis";

/**
 * Fetches token IDs owned by the connected user.
 *
 * NFT has no enumeration so we scan ownerOf(0..N) in a single multicall.
 * Performance optimization: we cache the highest-observed token id in
 * localStorage. On subsequent visits we scan only up to that bound + a
 * small head-room (16) instead of all the way to MAX_TOKEN_ID. New mints
 * are caught when the head-room slot returns a valid owner - that triggers
 * a follow-up wider scan. Result: typical visit is ~30-50 ownerOf calls
 * instead of 1001.
 */
const MAX_TOKEN_ID_LS_KEY = "cryptococks:knownMaxTokenId";
const HEAD_ROOM = 16;

function readKnownMaxFromLS(): number {
  if (typeof window === "undefined") return 0;
  const raw = window.localStorage.getItem(MAX_TOKEN_ID_LS_KEY);
  if (!raw) return 0;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function writeKnownMaxToLS(n: number): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(MAX_TOKEN_ID_LS_KEY, String(n)); } catch { /* quota */ }
}

export function useMyTokenIds() {
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient({ chainId: CONTRACT_ADDRESSES.chainId });

  const { data: tokenIds = [], isLoading, refetch } = useQuery({
    queryKey: ["myTokenIds", address ?? "", CONTRACT_ADDRESSES.chainId],
    queryFn: async (): Promise<bigint[]> => {
      if (!address || !publicClient) return [];

      // Quick check: if balance is 0, skip the scan entirely.
      const balance = (await publicClient.readContract({
        address: CONTRACT_ADDRESSES.NFT,
        abi: NFT_READ_ABI,
        functionName: "balanceOf",
        args: [address],
      })) as bigint;
      if (balance === 0n) return [];

      // Start with the cached upper bound + head room. If we find a hit
      // INSIDE the head-room zone (meaning a new mint exists beyond our
      // last-known max), widen the scan all the way to MAX_TOKEN_ID.
      const cachedMax = readKnownMaxFromLS();
      const initialUpper = Math.min(cachedMax + HEAD_ROOM, MAX_TOKEN_ID);

      const scan = async (upperInclusive: number): Promise<{ owners: { id: number; owner: string }[] }> => {
        const calls = Array.from({ length: upperInclusive + 1 }, (_, i) => ({
          address: CONTRACT_ADDRESSES.NFT as `0x${string}`,
          abi: NFT_READ_ABI,
          functionName: "ownerOf" as const,
          args: [BigInt(i)],
        }));
        const results = await publicClient.multicall({ contracts: calls, allowFailure: true });
        const owners: { id: number; owner: string }[] = [];
        for (let i = 0; i < results.length; i++) {
          const r = results[i];
          if (r.status === "success" && typeof r.result === "string") {
            owners.push({ id: i, owner: r.result as string });
          }
        }
        return { owners };
      };

      // First scan: cached bound + head room.
      const { owners: firstOwners } = await scan(initialUpper);
      const mine = (owners: { id: number; owner: string }[]) =>
        owners.filter((o) => o.owner.toLowerCase() === address.toLowerCase()).map((o) => BigInt(o.id));
      let myIds = mine(firstOwners);

      // Was there ANY token within the head-room slice (id > cachedMax)? If
      // yes, the contract has minted new tokens since we last cached - widen
      // the scan to MAX_TOKEN_ID so we don't miss any of the user's recents.
      const sawHeadRoomHit = firstOwners.some((o) => o.id > cachedMax);
      let highestSeen = firstOwners.reduce((m, o) => Math.max(m, o.id), cachedMax);

      if (sawHeadRoomHit && initialUpper < MAX_TOKEN_ID) {
        const { owners: secondOwners } = await scan(MAX_TOKEN_ID);
        myIds = mine(secondOwners);
        highestSeen = secondOwners.reduce((m, o) => Math.max(m, o.id), highestSeen);
      }

      // If the user's balance doesn't match what we found, fall back to the
      // full scan once. Protects against the case where someone owns very-
      // recently-minted tokens and our cached bound is way out of date.
      if (BigInt(myIds.length) < balance && initialUpper < MAX_TOKEN_ID) {
        const { owners: fullOwners } = await scan(MAX_TOKEN_ID);
        myIds = mine(fullOwners);
        highestSeen = fullOwners.reduce((m, o) => Math.max(m, o.id), highestSeen);
      }

      writeKnownMaxToLS(highestSeen);
      myIds.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
      return myIds;
    },
    enabled: Boolean(isConnected && address && publicClient),
    // 5 min stale time + window-focus refetch is a good balance for ownership
    // data which only changes on mint or transfer.
    staleTime: 5 * 60 * 1000,
    refetchOnMount: false,
    refetchOnWindowFocus: true,
    retry: QUERY_RETRY_COUNT,
    retryDelay: (attemptIndex) => QUERY_RETRY_DELAY_MS * Math.pow(2, attemptIndex),
  });

  return { tokenIds, isLoading, refetch };
}
