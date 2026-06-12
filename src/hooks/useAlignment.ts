"use client";

import { usePublicClient } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { CONTRACT_ADDRESSES } from "@/config/contracts";
import { STALE_TIME_MS } from "@/config/app-config";
import { NFT_READ_ABI } from "@/abis";

/**
 * Read the D&D 9-alignment value for a single token.
 * Returns the packed uint8 in [0,8]: lawChaos*3 + goodEvil.
 * Returns null while loading or if the token doesn't exist / has been burned.
 *
 * Alignment is permanent identity (set at mint, deleted only on burn) so it's
 * heavily cacheable - staleTime matches other read hooks.
 */
export function useAlignment(tokenId: bigint | undefined) {
  const publicClient = usePublicClient({ chainId: CONTRACT_ADDRESSES.chainId });

  const { data, isLoading } = useQuery({
    queryKey: ["alignment", String(tokenId ?? ""), CONTRACT_ADDRESSES.chainId],
    queryFn: async (): Promise<number | null> => {
      if (!publicClient || tokenId === undefined) return null;
      try {
        const result = (await publicClient.readContract({
          address: CONTRACT_ADDRESSES.NFT,
          abi: NFT_READ_ABI,
          functionName: "alignment",
          args: [tokenId],
        })) as number;
        return Number(result);
      } catch {
        return null;
      }
    },
    enabled: Boolean(publicClient && tokenId !== undefined),
    staleTime: STALE_TIME_MS,
  });

  return { alignment: data ?? null, isLoading };
}

/**
 * Batched multicall version: fetch alignment for many tokens in one RPC.
 * Use this on lists (The Club, leaderboard, etc.) to avoid N+1 reads.
 * Returns a Map<tokenIdString, packed>. Missing/burned tokens are simply absent.
 */
export function useAlignments(tokenIds: readonly bigint[]) {
  const publicClient = usePublicClient({ chainId: CONTRACT_ADDRESSES.chainId });
  const idKey = tokenIds.map(String).join(",");

  const { data, isLoading } = useQuery({
    queryKey: ["alignments", idKey, CONTRACT_ADDRESSES.chainId],
    queryFn: async (): Promise<Map<string, number>> => {
      const out = new Map<string, number>();
      if (!publicClient || tokenIds.length === 0) return out;

      const calls = tokenIds.map((id) => ({
        address: CONTRACT_ADDRESSES.NFT as `0x${string}`,
        abi: NFT_READ_ABI,
        functionName: "alignment" as const,
        args: [id] as const,
      }));

      const results = await publicClient.multicall({ contracts: calls, allowFailure: true });
      for (let i = 0; i < results.length; i++) {
        const r = results[i];
        if (r.status === "success") {
          out.set(String(tokenIds[i]), Number(r.result));
        }
      }
      return out;
    },
    enabled: Boolean(publicClient) && tokenIds.length > 0,
    staleTime: STALE_TIME_MS,
  });

  return { alignments: data ?? new Map<string, number>(), isLoading };
}
