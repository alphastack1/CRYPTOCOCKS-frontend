"use client";

/**
 * Shared care-action state machine. Wraps the on-chain CockCare.care(tokenId,
 * action, rpsChoice) call so any scene (Feed / Groom / Train) can render
 * the right UI without duplicating the multicall + tx + delta-reveal logic.
 *
 * Returned shape:
 *   - vitals          → current mood / energy / grit (effective values after decay)
 *   - readiness       → per-action "is today's slot still available"
 *   - streak / fee    → for the streak chip + tx value
 *   - busy            → wallet sign / tx pending
 *   - lastDelta       → after a successful tx, { stat, amount, rpsUsed } so the
 *                       scene can show a +N float / reveal animation
 *   - invoke(action, rps) → run the care call. State snapshots are taken before
 *                           the tx so we can compute the delta after.
 *
 * Mirrors src/app/cock/[id]/care/CareContent.tsx's logic verbatim, just
 * promoted out of the page so it can be re-used by Phase B's inline scenes.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useAccount, usePublicClient, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CONTRACT_ADDRESSES } from "@/config/contracts";
import { NFT_READ_ABI, CARE_READ_ABI, CARE_WRITE_ABI } from "@/abis";

export type CareAction = 0 | 1 | 2;       // 0=FEED, 1=GROOM, 2=TRAIN
export type RpsChoice  = 0 | 1 | 2;        // 0=ROCK, 1=PAPER, 2=SCISSORS
export type StatKey = "mood" | "energy" | "grit";

export interface CareVitals {
  mood: number;
  energy: number;
  grit: number;
  feedReady: boolean;
  groomReady: boolean;
  trainReady: boolean;
  streak: number;
  fee: bigint;
  owner: string;
  name: string;
}

export interface CareDelta {
  stat: StatKey;
  amount: number;
  rpsUsed: RpsChoice;
}

const ACTION_STAT: Record<CareAction, StatKey> = {
  0: "energy",
  1: "mood",
  2: "grit",
};

export function useCareActions(tokenId: bigint | null) {
  const queryClient = useQueryClient();
  const { address } = useAccount();
  const publicClient = usePublicClient({ chainId: CONTRACT_ADDRESSES.chainId });

  // Multicall: ownerOf + cockNames + getEffectiveStats + careData + careFee
  const { data: state, refetch, isLoading } = useQuery({
    queryKey: ["careActions", String(tokenId ?? ""), CONTRACT_ADDRESSES.chainId],
    queryFn: async (): Promise<CareVitals | null> => {
      if (!publicClient || tokenId === null) return null;
      const calls = [
        { address: CONTRACT_ADDRESSES.NFT,  abi: NFT_READ_ABI,  functionName: "ownerOf" as const,           args: [tokenId] as const },
        { address: CONTRACT_ADDRESSES.NFT,  abi: NFT_READ_ABI,  functionName: "cockNames" as const,         args: [tokenId] as const },
        { address: CONTRACT_ADDRESSES.CARE, abi: CARE_READ_ABI, functionName: "getEffectiveStats" as const, args: [tokenId] as const },
        { address: CONTRACT_ADDRESSES.CARE, abi: CARE_READ_ABI, functionName: "careData" as const,          args: [tokenId] as const },
        { address: CONTRACT_ADDRESSES.CARE, abi: CARE_READ_ABI, functionName: "careFee" as const,           args: [] as const },
      ];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const results = await publicClient.multicall({ contracts: calls as any, allowFailure: true });
      const r = (i: number) => results[i];
      const owner = r(0) && r(0)!.status === "success" ? (r(0)!.result as string) : null;
      if (!owner) return null;
      const name = r(1) && r(1)!.status === "success" ? String(r(1)!.result) : "";
      const eff = r(2) && r(2)!.status === "success" ? (r(2)!.result as readonly unknown[]) : null;
      const care = r(3) && r(3)!.status === "success" ? (r(3)!.result as readonly unknown[]) : null;
      const fee = r(4) && r(4)!.status === "success" ? (r(4)!.result as bigint) : 0n;

      const mood   = eff ? Number(eff[0]) : 50;
      const energy = eff ? Number(eff[1]) : 50;
      const grit   = eff ? Number(eff[2]) : 50;
      const lastFeedDay  = care ? Number(care[0]) : 0;
      const lastGroomDay = care ? Number(care[1]) : 0;
      const lastTrainDay = care ? Number(care[2]) : 0;
      const streak       = care ? Number(care[4]) : 0;
      const today = Math.floor(Date.now() / 86_400_000);
      return {
        owner,
        name,
        mood, energy, grit,
        feedReady:  today > lastFeedDay,
        groomReady: today > lastGroomDay,
        trainReady: today > lastTrainDay,
        streak,
        fee,
      };
    },
    enabled: Boolean(publicClient && tokenId !== null),
    // SOURCE OF TRUTH = the contract. Vitals + per-day readiness flags
    // change with every care action; we want the freshest read possible
    // on scene mount, with localStorage acting only as a first-paint
    // shortcut (data is shown instantly, then refreshed in the background).
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

  const isOwner = Boolean(address && state?.owner && state.owner.toLowerCase() === address.toLowerCase());

  // ── Tx flow ─────────────────────────────────────────────────────────────
  const { writeContract, data: txHash, isPending: isSigning, error: writeError, reset: resetTx } = useWriteContract();
  const { isLoading: isWaiting, isSuccess: txSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  const [pendingAction, setPendingAction] = useState<CareAction | null>(null);
  // `isRefreshing` covers the dead-time between tx-confirmed and delta-shown.
  // Without this the sprite snaps back to idle for 1.5-3s while we wait for
  // the RPC to catch up, which feels broken. With it we hold the busy state
  // visually until the +N animation lands.
  const [isRefreshing, setIsRefreshing] = useState(false);
  const preStatsRef = useRef<{ mood: number; energy: number; grit: number } | null>(null);
  const submittedRpsRef = useRef<RpsChoice>(0);

  const [lastDelta, setLastDelta] = useState<CareDelta | null>(null);

  useEffect(() => {
    if (!writeError) return;
    setPendingAction(null);
    setIsRefreshing(false);
    preStatsRef.current = null;
  }, [writeError]);

  // After tx confirms: refetch with retry, compute delta, expose for the scene.
  useEffect(() => {
    if (!txSuccess) return;
    const action = pendingAction;
    if (action === null) return;
    const before = preStatsRef.current;
    const usedRps = submittedRpsRef.current;
    const statKey = ACTION_STAT[action];

    setPendingAction(null);
    setIsRefreshing(true);
    resetTx();
    queryClient.invalidateQueries({ queryKey: ["careActions"] });
    queryClient.invalidateQueries({ queryKey: ["activeCockData"] });
    queryClient.invalidateQueries({ queryKey: ["careHub"] });
    queryClient.invalidateQueries({ queryKey: ["cockHub"] });
    preStatsRef.current = null;

    (async () => {
      // Public Mantle Sepolia RPCs can lag a block after a tx confirms - wait,
      // then if the day-flag still looks stale, retry once.
      await new Promise((r) => window.setTimeout(r, 1500));
      let res = await refetch();
      const stillStale = res.data && (
        (action === 0 && res.data.feedReady) ||
        (action === 1 && res.data.groomReady) ||
        (action === 2 && res.data.trainReady)
      );
      if (stillStale) {
        await new Promise((r) => window.setTimeout(r, 1500));
        res = await refetch();
      }
      const after = res.data;
      if (!before || !after) {
        setLastDelta({ stat: statKey, amount: 0, rpsUsed: usedRps });
        return;
      }
      const beforeVal = before[statKey];
      const afterVal  = after[statKey];
      setLastDelta({ stat: statKey, amount: afterVal - beforeVal, rpsUsed: usedRps });
      setIsRefreshing(false);
    })().catch(() => {
      setLastDelta({ stat: statKey, amount: 0, rpsUsed: usedRps });
      setIsRefreshing(false);
    });
  }, [txSuccess, pendingAction, queryClient, refetch, resetTx]);

  const invoke = useMemo(() => (action: CareAction, rps: RpsChoice) => {
    if (tokenId === null || !state) return;
    preStatsRef.current = { mood: state.mood, energy: state.energy, grit: state.grit };
    submittedRpsRef.current = rps;
    setPendingAction(action);
    setLastDelta(null);
    writeContract({
      address: CONTRACT_ADDRESSES.CARE,
      abi: CARE_WRITE_ABI,
      functionName: "care",
      args: [tokenId, action, rps],
      value: state.fee,
    });
  }, [tokenId, state, writeContract]);

  const clearDelta = useMemo(() => () => setLastDelta(null), []);

  // isBusy now spans sign -> waiting -> post-tx refresh -> delta-shown.
  // The scene reads it to keep the busy sprite mode + locked picker until
  // we have a real result to show.
  const isBusy = (pendingAction !== null && (isSigning || isWaiting)) || isRefreshing;

  return {
    vitals: state ?? null,
    isLoading,
    isOwner,
    pendingAction,
    isBusy,
    isSigning,
    isWaiting,
    isRefreshing,
    error: writeError,
    lastDelta,
    invoke,
    clearDelta,
  };
}
