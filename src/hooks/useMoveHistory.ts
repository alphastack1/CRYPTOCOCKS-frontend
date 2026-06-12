"use client";

import { usePublicClient } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { CONTRACT_ADDRESSES } from "@/config/contracts";
import { decodeMoves, Move } from "@/lib/move-encoding";
const LAST_N = 5;

const MoveRevealedEvent = {
  type: "event" as const,
  name: "MoveRevealed",
  inputs: [
    { name: "challengeId", type: "uint256", indexed: true },
    { name: "cockId", type: "uint256", indexed: true },
    { name: "move", type: "uint32", indexed: false },
  ],
};

export interface MoveReveal {
  challengeId: bigint;
  cockId: bigint;
  move: number;
  moveName: string;
}

const MOVE_LABELS: Record<Move, string> = {
  0: "UP",
  1: "DOWN",
  2: "LEFT",
  3: "RIGHT",
};

function summarizeMoves(encoded: number) {
  const moves = decodeMoves(encoded);
  const summary = moves.slice(0, 3).map((m) => MOVE_LABELS[m]).join(" · ");
  return summary || "GRID MOVES";
}

/** Fetches MoveRevealed events for a cock and returns last N moves (newest first). */
export function useMoveHistory(cockId: bigint | number | null, options?: { enabled?: boolean }) {
  const publicClient = usePublicClient();
  const enabled = (options?.enabled !== false) && cockId != null;

  const { data: moves = [], isLoading } = useQuery({
    queryKey: ["moveHistory", publicClient?.chain?.id, String(cockId)],
    queryFn: async (): Promise<MoveReveal[]> => {
      if (!publicClient || cockId == null) return [];
      const id = typeof cockId === "number" ? BigInt(cockId) : cockId;
      const logs = await publicClient.getLogs({
        address: CONTRACT_ADDRESSES.ARENA,
        event: MoveRevealedEvent,
        args: { cockId: id },
        fromBlock: "earliest",
        toBlock: "latest",
      });
      const out: MoveReveal[] = logs.map((log) => {
        const move = (log.args as { move: number }).move;
        const moveName = summarizeMoves(move);
        return {
          challengeId: (log.args as { challengeId: bigint }).challengeId,
          cockId: (log.args as { cockId: bigint }).cockId,
          move,
          moveName,
        };
      });
      return out.slice(-LAST_N).reverse();
    },
    enabled,
    staleTime: 60_000,
  });

  return { moves, isLoading };
}
