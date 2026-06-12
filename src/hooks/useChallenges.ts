"use client";

import { usePublicClient } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { CONTRACT_ADDRESSES } from "@/config/contracts";
import { STALE_TIME_MS, REFETCH_INTERVAL_MS, MAX_CHALLENGE_ID } from "@/config/app-config";
import { CocksArenaABI } from "@/abis";

/** Challenge state enum from CocksArena.sol - commit-reveal version */
export const ChallengeState = {
  None: 0,
  Pending: 1,
  Accepted: 2,
  HypePhase: 3,   // = Committed (both players committed, reveal window open)
  Resolving: 4,   // = Revealing (at least one player revealed)
  Completed: 5,
  Cancelled: 6,
} as const;

export type ChallengeStateKey = keyof typeof ChallengeState;

export interface ChallengeData {
  challengeId: number;
  cock1Id: bigint;
  cock2Id: bigint;
  fighter1: `0x${string}`;
  fighter2: `0x${string}`;
  state: number;
  fighter1Ready: boolean;
  fighter2Ready: boolean;
  hypeEndsAt: bigint;
  readyTimeoutAt: bigint;
  winner: `0x${string}`;
}

export interface UseChallengesOptions {
  /** When false, query does not run (e.g. until client mounted to avoid blocking nav). Default true. */
  enabled?: boolean;
}

/**
 * Fetches challenges 0..MAX_CHALLENGE_ID where state !== None.
 * Uses multicall to batch all reads into a single RPC round trip (massive speed improvement).
 */
export function useChallenges(options?: UseChallengesOptions) {
  const publicClient = usePublicClient();
  const enabled = options?.enabled !== false;

  const { data: challenges = [], isLoading, refetch } = useQuery({
    queryKey: ["arenaChallenges", publicClient?.chain?.id],
    queryFn: async (): Promise<ChallengeData[]> => {
      if (!publicClient) return [];

      // Batch all challenge reads via multicall (single RPC round trip)
      const calls = Array.from({ length: MAX_CHALLENGE_ID + 1 }, (_, id) => ({
        address: CONTRACT_ADDRESSES.ARENA as `0x${string}`,
        abi: CocksArenaABI as unknown as readonly unknown[],
        functionName: "challenges" as const,
        args: [BigInt(id)] as const,
      }));

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const results = await publicClient.multicall({ contracts: calls as any, allowFailure: true });

      const list: ChallengeData[] = [];
      for (let id = 0; id < results.length; id++) {
        const r = results[id];
        if (r.status !== "success" || !r.result) continue;
        // 16-field struct: cock1Id, cock2Id, fighter1, fighter2, commit1, commit2, moves1, moves2, revealed1, revealed2, state, fighter1Ready, fighter2Ready, hypeEndsAt, readyTimeoutAt, winner
        const c = r.result as [bigint, bigint, `0x${string}`, `0x${string}`, unknown, unknown, unknown, unknown, unknown, unknown, number, boolean, boolean, bigint, bigint, `0x${string}`];
        const [cock1Id, cock2Id, fighter1, fighter2, , , , , , , state, fighter1Ready, fighter2Ready, hypeEndsAt, readyTimeoutAt, winner] = c;
        if (state === ChallengeState.None) continue;
        list.push({
          challengeId: id,
          cock1Id,
          cock2Id,
          fighter1,
          fighter2,
          state,
          fighter1Ready,
          fighter2Ready,
          hypeEndsAt,
          readyTimeoutAt,
          winner,
        });
      }

      const sorted = list.sort((a, b) => b.challengeId - a.challengeId);
      if (typeof window !== "undefined") {
        console.log("[CRYPTOCOCKS] useChallenges: multicall", { count: sorted.length, ids: sorted.map((c) => c.challengeId), arena: CONTRACT_ADDRESSES.ARENA });
      }
      return sorted;
    },
    enabled: Boolean(publicClient) && enabled,
    staleTime: STALE_TIME_MS,
    refetchInterval: REFETCH_INTERVAL_MS,
    placeholderData: (prev) => prev ?? [],
  });

  const pending = challenges.filter((c) => c.state === ChallengeState.Pending);
  const accepted = challenges.filter((c) => c.state === ChallengeState.Accepted);
  const hypePhase = challenges.filter((c) => c.state === ChallengeState.HypePhase);
  const resolving = challenges.filter((c) => c.state === ChallengeState.Resolving);
  const completed = challenges.filter((c) => c.state === ChallengeState.Completed);

  return {
    challenges,
    pending,
    accepted,
    hypePhase,
    resolving,
    completed,
    isLoading,
    refetch,
  };
}
