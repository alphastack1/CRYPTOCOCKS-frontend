"use client";

import { usePublicClient } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { CONTRACT_ADDRESSES } from "@/config/contracts";
import { STALE_TIME_MS, REFETCH_INTERVAL_MS } from "@/config/app-config";
import { CocksBettingABI } from "@/abis";

export interface OddsData {
  totalPool: bigint;
  oddsFor1: bigint;
  oddsFor2: bigint;
  pct1: bigint;
  pct2: bigint;
}

export function useOdds(challengeId: number | undefined) {
  const publicClient = usePublicClient();

  return useQuery({
    queryKey: ["bettingOdds", challengeId, publicClient?.chain?.id],
    queryFn: async (): Promise<OddsData | null> => {
      if (!publicClient || challengeId === undefined) return null;
      try {
        const data = (await publicClient.readContract({
          address: CONTRACT_ADDRESSES.BETTING,
          abi: CocksBettingABI as unknown as readonly unknown[],
          functionName: "getCurrentOdds",
          args: [BigInt(challengeId)],
        })) as [bigint, bigint, bigint, bigint, bigint];
        const [totalPool, oddsFor1, oddsFor2, pct1, pct2] = data;
        return { totalPool, oddsFor1, oddsFor2, pct1, pct2 };
      } catch {
        return null;
      }
    },
    enabled: Boolean(publicClient && challengeId !== undefined),
    staleTime: STALE_TIME_MS,
    refetchInterval: REFETCH_INTERVAL_MS,
  });
}
