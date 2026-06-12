"use client";

import { usePublicClient } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { CONTRACT_ADDRESSES } from "@/config/contracts";
import { STALE_TIME_MS } from "@/config/app-config";
import { NFT_READ_ABI } from "@/abis";
import { decodeMoves, type Move } from "@/lib/move-encoding";

export interface BattleRecord {
  challengeId: bigint;
  /** Encoded uint32 move sequence */
  move: number;
  won: boolean;
  /** First few decoded move names, for compact display */
  moveSummary: string;
}

const MOVE_LABELS: Record<Move, string> = {
  0: "UP",
  1: "DOWN",
  2: "LEFT",
  3: "RIGHT",
};

function summarizeMoves(encoded: number): string {
  const moves = decodeMoves(encoded);
  return moves.slice(0, 3).map((m) => MOVE_LABELS[m]).join(" · ") || "GRID MOVES";
}

/**
 * Read the NFT contract's on-chain `moveHistory(id, i)` array via multicall.
 * Unlike `useMoveHistory` (which reads arena MoveRevealed events and lacks
 * win/loss info), this hook returns the authoritative struct with `won` set
 * by the arena at battle resolution time.
 *
 * Probes up to MAX_PROBE indices in one multicall, stopping at the first
 * failed read (the array getter reverts past length).
 */
export function useBattleHistory(tokenId: bigint | undefined, options?: { maxProbe?: number }) {
  const publicClient = usePublicClient({ chainId: CONTRACT_ADDRESSES.chainId });
  const maxProbe = options?.maxProbe ?? 20;

  const { data: history = [], isLoading } = useQuery({
    queryKey: ["battleHistory", String(tokenId ?? ""), CONTRACT_ADDRESSES.chainId, maxProbe],
    queryFn: async (): Promise<BattleRecord[]> => {
      if (!publicClient || tokenId === undefined) return [];
      const calls = Array.from({ length: maxProbe }, (_, i) => ({
        address: CONTRACT_ADDRESSES.NFT as `0x${string}`,
        abi: NFT_READ_ABI,
        functionName: "moveHistory" as const,
        args: [tokenId, BigInt(i)] as const,
      }));
      const results = await publicClient.multicall({ contracts: calls, allowFailure: true });
      const out: BattleRecord[] = [];
      for (const r of results) {
        if (r.status !== "success") break; // hit end of array
        const tuple = r.result as readonly [bigint, number, boolean];
        out.push({
          challengeId: tuple[0],
          move: Number(tuple[1]),
          won: Boolean(tuple[2]),
          moveSummary: summarizeMoves(Number(tuple[1])),
        });
      }
      // Newest first
      return out.reverse();
    },
    enabled: Boolean(publicClient && tokenId !== undefined),
    staleTime: STALE_TIME_MS,
  });

  const wins = history.filter((h) => h.won).length;
  const losses = history.length - wins;
  return { history, wins, losses, isLoading };
}
