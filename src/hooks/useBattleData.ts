"use client";

/**
 * Single-source data hook for the SceneBattle game-style battle screen.
 * Wraps the multicall + getLogs reads that BattleDetailContent does, but
 * exposes a flat, easy-to-consume shape so the new battle UI can focus on
 * rendering instead of plumbing.
 *
 * Reads:
 *   - challenges(challengeId)     → state, fighters, cock ids, hype end
 *   - cocks(cockId)               → seed + level + locked MNT, both cocks
 *   - cockNames(cockId)           → display name, both cocks
 *   - alignment(cockId)           → D&D code, both cocks
 *   - pools(challengeId)          → betting pool split
 *   - hasBet event lookup         → did the connected wallet bet?
 *   - GridBattleRevealed event    → final moves for completed battles
 *
 * All in ONE multicall + a chunked-window event scan, so the user pays a
 * single round-trip for the whole screen.
 */
import { useQuery } from "@tanstack/react-query";
import { useAccount, usePublicClient } from "wagmi";
import { CONTRACT_ADDRESSES, ALIGNMENT_CODES } from "@/config/contracts";
import { CocksArenaABI, BETTING_READ_ABI, NFT_READ_ABI } from "@/abis";

export const BattlePhase = {
  None: 0,
  Pending: 1,
  Accepted: 2,
  HypePhase: 3,
  Resolving: 4,
  Completed: 5,
  Cancelled: 6,
} as const;
export type BattlePhase = typeof BattlePhase[keyof typeof BattlePhase];

export interface BattleFighter {
  cockId: bigint;
  seed: string;
  name: string;
  level: number;
  lockedEth: bigint;
  alignmentCode: string | null;
  owner: `0x${string}`;
  isMe: boolean;
  ready: boolean;
}

export interface BattlePool {
  total: bigint;
  on1: bigint;
  on2: bigint;
  pct1: number; // 0..100
  pct2: number;
}

export interface BattleData {
  challengeId: number;
  phase: BattlePhase;
  hypeEndsAt: bigint;
  readyTimeoutAt: bigint;
  winner: `0x${string}`;
  /** Which fighter slot won (1 or 2), null until completed. */
  winnerSlot: 1 | 2 | null;
  fighter1: BattleFighter;
  fighter2: BattleFighter | null; // null on Pending (no second fighter yet)
  pool: BattlePool;
  /** True if the connected wallet placed a bet on this challenge. */
  myBet: { outcome: 1 | 2; amount: bigint } | null;
  /** Both move sequences (32-bit encoded) once revealed. */
  reveal: { player1Moves: number; player2Moves: number; winnerTurn: number } | null;
}

const BetPlacedEvent = {
  type: "event" as const,
  name: "BetPlaced",
  inputs: [
    { name: "challengeId", type: "uint256", indexed: true },
    { name: "bettor", type: "address", indexed: true },
    { name: "outcome", type: "uint8", indexed: false },
    { name: "amount", type: "uint256", indexed: false },
  ],
} as const;

const GridBattleRevealedEvent = {
  type: "event" as const,
  name: "GridBattleRevealed",
  inputs: [
    { name: "challengeId", type: "uint256", indexed: true },
    { name: "player1Moves", type: "uint32", indexed: false },
    { name: "player2Moves", type: "uint32", indexed: false },
    { name: "winnerTurn", type: "uint8", indexed: false },
    { name: "winner", type: "uint8", indexed: false },
  ],
} as const;

export function useBattleData(challengeId: number | null) {
  const { address } = useAccount();
  const publicClient = usePublicClient({ chainId: CONTRACT_ADDRESSES.chainId });

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["battleData", publicClient?.chain?.id ?? 0, challengeId, address ?? ""],
    queryFn: async (): Promise<BattleData | null> => {
      if (!publicClient || challengeId === null || challengeId < 0) return null;
      // 1. Challenge struct
      const challenge = (await publicClient.readContract({
        address: CONTRACT_ADDRESSES.ARENA,
        abi: CocksArenaABI as unknown as readonly unknown[],
        functionName: "challenges",
        args: [BigInt(challengeId)],
      })) as readonly [
        bigint, bigint, `0x${string}`, `0x${string}`,
        unknown, unknown, unknown, unknown, unknown, unknown,
        number, boolean, boolean, bigint, bigint, `0x${string}`
      ];
      const cock1Id = challenge[0];
      const cock2Id = challenge[1];
      const fighter1Addr = challenge[2];
      const fighter2Addr = challenge[3];
      const phase = challenge[10] as BattlePhase;
      const fighter1Ready = challenge[11];
      const fighter2Ready = challenge[12];
      const hypeEndsAt = challenge[13];
      const readyTimeoutAt = challenge[14];
      const winner = challenge[15];

      // 2. Fighter metadata (cocks + names + alignment for both cocks) +
      //    pool (single call). All batched into one multicall.
      const cockCalls = (id: bigint) => ([
        { address: CONTRACT_ADDRESSES.NFT, abi: NFT_READ_ABI, functionName: "cocks" as const, args: [id] as const },
        { address: CONTRACT_ADDRESSES.NFT, abi: NFT_READ_ABI, functionName: "cockNames" as const, args: [id] as const },
        { address: CONTRACT_ADDRESSES.NFT, abi: NFT_READ_ABI, functionName: "alignment" as const, args: [id] as const },
      ]);
      const calls: Array<{ address: `0x${string}`; abi: readonly unknown[]; functionName: string; args: readonly unknown[] }> = [];
      calls.push(...cockCalls(cock1Id));
      if (cock2Id > 0n) calls.push(...cockCalls(cock2Id));
      calls.push({
        address: CONTRACT_ADDRESSES.BETTING,
        abi: BETTING_READ_ABI as unknown as readonly unknown[],
        functionName: "pools",
        args: [BigInt(challengeId)],
      });

      const res = await publicClient.multicall({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        contracts: calls as any,
        allowFailure: true,
      });

      const readFighter = (offset: number, id: bigint, ownerAddr: `0x${string}`, ready: boolean, isMe: boolean): BattleFighter => {
        const r0 = res[offset];
        const r1 = res[offset + 1];
        const r2 = res[offset + 2];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const c = (r0 && r0.status === "success" ? r0.result : null) as any;
        const name = r1 && r1.status === "success" ? String(r1.result) : "";
        const alignNum = r2 && r2.status === "success" ? Number(r2.result) : undefined;
        return {
          cockId: id,
          seed: (c?.seed ?? c?.[1] ?? "") as string,
          name: name || `#${id}`,
          level: Number(c?.level ?? c?.[2] ?? 1),
          lockedEth: (c?.lockedEth ?? c?.[0] ?? 0n) as bigint,
          alignmentCode: alignNum !== undefined ? ALIGNMENT_CODES[alignNum] : null,
          owner: ownerAddr,
          isMe: Boolean(address && ownerAddr.toLowerCase() === address.toLowerCase()),
          ready,
        };
      };

      const fighter1 = readFighter(0, cock1Id, fighter1Addr, fighter1Ready, false);
      let fighter2: BattleFighter | null = null;
      let poolOffset = 3;
      if (cock2Id > 0n) {
        fighter2 = readFighter(3, cock2Id, fighter2Addr, fighter2Ready, false);
        poolOffset = 6;
      }
      // Override isMe based on connected address
      fighter1.isMe = Boolean(address && fighter1Addr.toLowerCase() === address.toLowerCase());
      if (fighter2) fighter2.isMe = Boolean(address && fighter2Addr.toLowerCase() === address.toLowerCase());

      const poolR = res[poolOffset];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const poolRaw = (poolR && poolR.status === "success" ? poolR.result : null) as any;
      const on1 = (poolRaw?.[3] ?? 0n) as bigint;
      const on2 = (poolRaw?.[4] ?? 0n) as bigint;
      const total = on1 + on2;
      const totalN = Number(total);
      const pool: BattlePool = {
        total,
        on1, on2,
        pct1: totalN > 0 ? (Number(on1) / totalN) * 100 : 50,
        pct2: totalN > 0 ? (Number(on2) / totalN) * 100 : 50,
      };

      // 3. hasBet + reveal (event-log queries, chunked windows for public RPCs)
      //    We do these in parallel since they hit different contracts.
      const latestBlock = await publicClient.getBlockNumber();
      const CHUNK = 50_000n;
      const MAX_LOOKBACK = 1_000_000n;
      const lowest = latestBlock > MAX_LOOKBACK ? latestBlock - MAX_LOOKBACK : 0n;

      const myBetPromise: Promise<{ outcome: 1 | 2; amount: bigint } | null> = (async () => {
        if (!address) return null;
        let to = latestBlock;
        while (to >= lowest) {
          const from = to > CHUNK ? to - CHUNK : 0n;
          try {
            const logs = await publicClient.getLogs({
              address: CONTRACT_ADDRESSES.BETTING,
              event: BetPlacedEvent,
              args: { challengeId: BigInt(challengeId), bettor: address as `0x${string}` },
              fromBlock: from,
              toBlock: to,
            });
            if (logs.length > 0) {
              // Take the most recent log
              const latest = logs[logs.length - 1];
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const a = latest.args as any;
              return { outcome: Number(a.outcome) as 1 | 2, amount: a.amount as bigint };
            }
          } catch { /* RPC rejected — skip window */ }
          if (from === 0n) break;
          to = from - 1n;
        }
        return null;
      })();

      const revealPromise: Promise<BattleData["reveal"]> = (async () => {
        if (phase !== BattlePhase.Completed) return null;
        let to = latestBlock;
        while (to >= lowest) {
          const from = to > CHUNK ? to - CHUNK : 0n;
          try {
            const logs = await publicClient.getLogs({
              address: CONTRACT_ADDRESSES.ARENA,
              event: GridBattleRevealedEvent,
              args: { challengeId: BigInt(challengeId) },
              fromBlock: from,
              toBlock: to,
            });
            if (logs.length > 0) {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const a = logs[logs.length - 1].args as any;
              return {
                player1Moves: Number(a.player1Moves),
                player2Moves: Number(a.player2Moves),
                winnerTurn: Number(a.winnerTurn),
              };
            }
          } catch { /* skip */ }
          if (from === 0n) break;
          to = from - 1n;
        }
        return null;
      })();

      const [myBet, reveal] = await Promise.all([myBetPromise, revealPromise]);

      // Compute winnerSlot from winner address
      let winnerSlot: 1 | 2 | null = null;
      if (phase === BattlePhase.Completed && winner !== "0x0000000000000000000000000000000000000000") {
        if (winner.toLowerCase() === fighter1Addr.toLowerCase()) winnerSlot = 1;
        else if (winner.toLowerCase() === fighter2Addr.toLowerCase()) winnerSlot = 2;
      }

      return {
        challengeId,
        phase,
        hypeEndsAt,
        readyTimeoutAt,
        winner,
        winnerSlot,
        fighter1,
        fighter2,
        pool,
        myBet,
        reveal,
      };
    },
    enabled: Boolean(publicClient && challengeId !== null && challengeId >= 0),
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: 30_000,
  });

  return { data, isLoading, isError, refetch };
}
