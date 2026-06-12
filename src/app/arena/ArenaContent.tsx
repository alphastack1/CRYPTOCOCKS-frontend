"use client";

import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { useAccount, usePublicClient, useWriteContract, useReadContract, useWaitForTransactionReceipt } from "wagmi";
import { formatEther, parseEther } from "viem";
import { Navbar } from "@/components/Navbar";
import { CONTRACT_ADDRESSES } from "@/config/contracts";
import { IS_TESTNET } from "@/config/app-config";
import { CocksArenaABI, BETTING_WRITE_ABI, BETTING_READ_ABI, NFT_READ_ABI } from "@/abis";
import { useChallenges, ChallengeState, type ChallengeData } from "@/hooks/useChallenges";
import { useMyTokenIds } from "@/hooks/useMyTokenIds";
import { useCommitReveal } from "@/hooks/useCommitReveal";
import { encodeMoves } from "@/lib/move-encoding";
import { MoveInput } from "@/components/MoveInput";
import { useMoveHistory } from "@/hooks/useMoveHistory";
import { BettingPanel } from "@/components/BettingPanel";
import { CockImage } from "@/components/CockImage";
import { CockNameLabel } from "@/components/CockNameLabel";
import { useToast } from "@/components/ToastProvider";
import { HintButton } from "@/components/HintButton";
import Link from "next/link";
import { ShareToX } from "@/components/ShareToX";
import { NextStepBanner } from "@/components/NextStepBanner";
import { ClaimTab } from "@/components/ClaimTab";
import { friendlyError } from "@/lib/friendly-error";

const LOG = (msg: string, data?: Record<string, unknown>) => {
  if (typeof window === "undefined") return;
  console.log(`[CRYPTOCOCKS] Arena ${msg}`, data ?? "");
};

/** Fire-and-forget: ask backend to run resolve check (page load / after setReady). Works when deployed to Netlify. */
function triggerResolveCheck() {
  if (typeof window === "undefined") return;
  const url = `${window.location.origin}/.netlify/functions/trigger-resolve`;
  LOG("triggerResolveCheck", { url });
  fetch(url, { method: "GET", keepalive: true }).then((r) => r.json()).then((j) => LOG("triggerResolveCheck result", j)).catch((e) => LOG("triggerResolveCheck failed", { error: String(e) }));
}

function battleUrl(id: number) {
  if (typeof window === "undefined") return `/arena/${id}`;
  return `${window.location.origin}/arena/${id}`;
}

function MoveHistory({ cockId }: { cockId: bigint | number }) {
  const { moves } = useMoveHistory(cockId, { enabled: true });
  if (moves.length === 0) return null;
  return (
    <p className="text-[8px] text-[var(--text-muted)] uppercase mt-1">
      Last {moves.length}: {moves.map((m) => m.moveName).join(", ")}
    </p>
  );
}

// createChallenge(cockId) only - no hype param

export default function ArenaContent() {
  const [mounted, setMounted] = useState(false);
  const [arenaTab, setArenaTab] = useState<"battles" | "claim">("battles");
  const [battleFilter, setBattleFilter] = useState<"all" | "betting" | "open" | "ended">("all");
  const [visibleCount, setVisibleCount] = useState(10);
  const [demoMode, setDemoMode] = useState(false);
  const queryClient = useQueryClient();
  useEffect(() => {
    setMounted(true);
  }, []);
  useEffect(() => {
    if (typeof window === "undefined") return;
    setDemoMode(window.localStorage.getItem("demoMode") === "1");
  }, []);

  // Trigger backend resolve check on arena page load (and after setReady below) so battles can resolve without waiting for cron.
  useEffect(() => {
    if (!mounted) return;
    LOG("Arena mounted – contract addresses", { arena: CONTRACT_ADDRESSES.ARENA, nft: CONTRACT_ADDRESSES.NFT, betting: CONTRACT_ADDRESSES.BETTING });
    triggerResolveCheck();
  }, [mounted]);

  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient();
  const { tokenIds, refetch: refetchTokens } = useMyTokenIds();
  const { pending, accepted, hypePhase, resolving, completed, refetch: refetchChallenges } = useChallenges({ enabled: mounted });
  const demoChallenges = useMemo(() => {
    const now = Math.floor(Date.now() / 1000);
    const base: Omit<ChallengeData, "challengeId"> = {
      cock1Id: 2n,
      cock2Id: 3n,
      fighter1: "0x0000000000000000000000000000000000000001" as `0x${string}`,
      fighter2: "0x0000000000000000000000000000000000000002" as `0x${string}`,
      state: ChallengeState.Accepted,
      fighter1Ready: true,
      fighter2Ready: false,
      hypeEndsAt: BigInt(now + 45),
      readyTimeoutAt: BigInt(now + 3600),
      winner: "0x0000000000000000000000000000000000000000" as `0x${string}`,
    };
    return {
      pending: [{ ...base, challengeId: 9, state: ChallengeState.Pending, cock2Id: 0n, fighter2: "0x0000000000000000000000000000000000000000" as `0x${string}` }],
      accepted: [{ ...base, challengeId: 12, state: ChallengeState.Accepted }],
      hypePhase: [{ ...base, challengeId: 13, state: ChallengeState.HypePhase, fighter2Ready: true }],
      resolving: [] as ChallengeData[],
      completed: [] as ChallengeData[],
    };
  }, []);
  const effectiveChallenges = demoMode ? demoChallenges : { pending, accepted, hypePhase, resolving, completed };
  const isConnectedForActions = isConnected && !demoMode;
  const canViewRewards = isConnected || demoMode;
  const actionBlockedLabel = demoMode ? "DEMO MODE" : "Connect wallet";
  const pendingList = effectiveChallenges.pending;
  const acceptedList = effectiveChallenges.accepted;
  const hypeList = effectiveChallenges.hypePhase;
  const resolvingList = effectiveChallenges.resolving;
  const completedList = effectiveChallenges.completed;

  // Filter completed battles to the ones the connected user can actually claim.
  // claimBet(challengeId) reverts if the user (a) didn't place a bet, or
  // (b) already claimed. We scan BetPlaced + BetClaimed event logs (filtered
  // by bettor === address) to compute which completed-battle IDs are open.
  // Result: the Claim tab only surfaces real claimable bets, not every ended
  // battle. Chunked windows like in BattleDetailContent for RPC compatibility.
  const { data: userClaimableIds = [] } = useQuery({
    queryKey: ["userClaimable", publicClient?.chain?.id, address, completedList.map((c) => c.challengeId).join(",")],
    queryFn: async (): Promise<number[]> => {
      if (!publicClient || !address || completedList.length === 0) return [];
      const latestBlock = await publicClient.getBlockNumber();
      const CHUNK = 50_000n;
      const MAX_LOOKBACK = 1_000_000n;
      const lowestBlock = latestBlock > MAX_LOOKBACK ? latestBlock - MAX_LOOKBACK : 0n;
      const completedIds = new Set(completedList.map((c) => c.challengeId));
      const placedFor = new Set<number>();
      const claimedFor = new Set<number>();
      let toBlock = latestBlock;
      while (toBlock >= lowestBlock) {
        const fromBlock = toBlock > CHUNK ? toBlock - CHUNK : 0n;
        try {
          const [placedLogs, claimedLogs] = await Promise.all([
            publicClient.getLogs({
              address: CONTRACT_ADDRESSES.BETTING,
              event: {
                type: "event",
                name: "BetPlaced",
                inputs: [
                  { name: "challengeId", type: "uint256", indexed: true },
                  { name: "bettor", type: "address", indexed: true },
                  { name: "outcome", type: "uint8", indexed: false },
                  { name: "amount", type: "uint256", indexed: false },
                ],
              },
              args: { bettor: address },
              fromBlock,
              toBlock,
            }),
            publicClient.getLogs({
              address: CONTRACT_ADDRESSES.BETTING,
              event: {
                type: "event",
                name: "BetClaimed",
                inputs: [
                  { name: "challengeId", type: "uint256", indexed: true },
                  { name: "bettor", type: "address", indexed: true },
                  { name: "amount", type: "uint256", indexed: false },
                ],
              },
              args: { bettor: address },
              fromBlock,
              toBlock,
            }),
          ]);
          for (const log of placedLogs) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const id = Number((log.args as any).challengeId);
            if (completedIds.has(id)) placedFor.add(id);
          }
          for (const log of claimedLogs) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const id = Number((log.args as any).challengeId);
            claimedFor.add(id);
          }
        } catch {
          // RPC rejected this window — skip
        }
        if (fromBlock === 0n) break;
        toBlock = fromBlock - 1n;
      }
      // Open claims = placed AND completed AND not yet claimed.
      return [...placedFor].filter((id) => !claimedFor.has(id)).sort((a, b) => b - a);
    },
    enabled: Boolean(publicClient && address && completedList.length > 0 && !demoMode),
    staleTime: 60_000,
    retry: 1,
  });

  const claimableList = useMemo(
    () => completedList.filter((c) => userClaimableIds.includes(c.challengeId)),
    [completedList, userClaimableIds]
  );

  const { prepareCommit, getStoredCommit, clearStoredCommit } = useCommitReveal();
  const { toast, removeToast, updateToast } = useToast();
  const flowToastIdRef = useRef<string | null>(null);

  // No pre-warming needed - commit-reveal is local keccak256 (instant)

  const showFlowToast = useCallback(
    (message: string, type: "loading" | "success" | "error" | "info" = "loading") => {
      if (flowToastIdRef.current) {
        updateToast(flowToastIdRef.current, message, type);
      } else {
        flowToastIdRef.current = toast(message, type);
      }
      if (type !== "loading") {
        flowToastIdRef.current = null;
      }
    },
    [toast, updateToast]
  );

  const [acceptChallengeId, setAcceptChallengeId] = useState<string>("");
  const [acceptCockId, setAcceptCockId] = useState<string>("");
  const [resolveChallengeId, setResolveChallengeId] = useState<string>("");
  const [resolveStatus, setResolveStatus] = useState<"idle" | "resolve_tx" | "done" | "error">("idle");
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [hypeCountdown, setHypeCountdown] = useState<Record<number, number>>({});
  const [readyChallengeId, setReadyChallengeId] = useState<number | null>(null);
  const [readyStep, setReadyStep] = useState<"pick" | "encrypt" | "tx" | "retry" | null>(null);
  const [readyMoves, setReadyMoves] = useState<number[] | null>(null);

  const { writeContract, data: txHash, isPending: isWritePending, error: writeError } = useWriteContract();
  const {
    data: txReceipt,
    isLoading: isTxWaiting,
    isSuccess: isTxSuccess,
    isError: isTxError,
    error: txWaitError,
  } = useWaitForTransactionReceipt({ hash: txHash });
  const txToastIdRef = useRef<string | null>(null);

  const refetchAll = useCallback(() => {
    refetchChallenges();
    refetchTokens();
  }, [refetchChallenges, refetchTokens]);

  useEffect(() => {
    if (isTxSuccess && txHash && txReceipt) {
      LOG("Tx mined", { hash: txHash, status: txReceipt.status });
      if (txToastIdRef.current) {
        removeToast(txToastIdRef.current);
        txToastIdRef.current = null;
      }
      // On Mantle (and most chains) a tx can be MINED but with a revert status.
      // Surface that as an error toast instead of the misleading "TX CONFIRMED".
      if (txReceipt.status === "reverted") {
        toast("Tx reverted on chain. The action wasn't valid (e.g. already claimed, no bet placed, or insufficient funds).", "error");
      } else {
        toast("TX CONFIRMED!", "success");
      }
      queryClient.invalidateQueries({ queryKey: ["arenaChallenges"] });
      queryClient.invalidateQueries({ queryKey: ["myTokenIds"] });
      queryClient.invalidateQueries({ queryKey: ["userClaimable"] });
      refetchAll();
    }
  }, [isTxSuccess, txHash, txReceipt, refetchAll, toast, removeToast, queryClient]);

  useEffect(() => {
    if (isTxError && txWaitError) {
      LOG("Tx wait error", { message: txWaitError.message });
      if (txToastIdRef.current) {
        removeToast(txToastIdRef.current);
        txToastIdRef.current = null;
      }
      toast(friendlyError(txWaitError.message), "error");
    }
  }, [isTxError, txWaitError, toast, removeToast]);

  useEffect(() => {
    if (writeError) {
      if (txToastIdRef.current) {
        removeToast(txToastIdRef.current);
        txToastIdRef.current = null;
      }
      toast(friendlyError(writeError.message), "error");
    }
  }, [writeError, toast, removeToast]);

  useEffect(() => {
    if (isWritePending) {
      if (txToastIdRef.current) removeToast(txToastIdRef.current);
      txToastIdRef.current = toast("SIGNING...", "loading");
    }
  }, [isWritePending, toast, removeToast]);

  useEffect(() => {
    if (isTxWaiting) {
      if (txToastIdRef.current) removeToast(txToastIdRef.current);
      txToastIdRef.current = toast("WAITING FOR BLOCKS...", "loading");
    }
  }, [isTxWaiting, toast, removeToast]);

  useEffect(() => {
    if (effectiveChallenges.hypePhase.length === 0) return;
    const interval = setInterval(() => {
      const now = Math.floor(Date.now() / 1000);
      const next: Record<number, number> = {};
      effectiveChallenges.hypePhase.forEach((c) => {
        const end = Number(c.hypeEndsAt);
        next[c.challengeId] = end > now ? end - now : 0;
      });
      setHypeCountdown(next);
    }, 1000);
    return () => clearInterval(interval);
  }, [effectiveChallenges.hypePhase]);

  const acceptStakeQuery = useQuery({
    queryKey: ["acceptStake", publicClient?.chain?.id, acceptChallengeId, acceptCockId],
    queryFn: async (): Promise<{ valueEth: string; matched: boolean }> => {
      if (!publicClient || !acceptChallengeId || !acceptCockId) return { valueEth: "", matched: false };
      const c = effectiveChallenges.pending.find((x) => x.challengeId === Number(acceptChallengeId));
      if (!c) return { valueEth: "", matched: false };
      const cock1Locked = (await publicClient.readContract({
        address: CONTRACT_ADDRESSES.NFT,
        abi: NFT_READ_ABI,
        functionName: "getLockedEth",
        args: [c.cock1Id],
      })) as bigint;
      const cock2Locked = (await publicClient.readContract({
        address: CONTRACT_ADDRESSES.NFT,
        abi: NFT_READ_ABI,
        functionName: "getLockedEth",
        args: [BigInt(acceptCockId)],
      })) as bigint;
      if (cock2Locked >= cock1Locked) {
        return { valueEth: "", matched: true };
      }
      const shortfall = cock1Locked - cock2Locked;
      const fee = (shortfall * 1n) / 100n;
      return { valueEth: formatEther(shortfall + fee), matched: false };
    },
    enabled: Boolean(publicClient && acceptChallengeId && acceptCockId && !demoMode),
    staleTime: 30_000,
    gcTime: 5 * 60_000,
  });

  const handleAcceptChallenge = () => {
    if (!acceptChallengeId || !acceptCockId) return;
    const valueWei = acceptStakeQuery.data?.valueEth ? parseEther(acceptStakeQuery.data.valueEth) : 0n;
    LOG("Accept challenge", { challengeId: acceptChallengeId, cockId: acceptCockId, valueEth: acceptStakeQuery.data?.valueEth ?? "" });
    writeContract({
      address: CONTRACT_ADDRESSES.ARENA,
      abi: CocksArenaABI as unknown as readonly unknown[],
      functionName: "acceptChallenge",
      args: [BigInt(acceptChallengeId), BigInt(acceptCockId)],
      value: valueWei,
    } as unknown as Parameters<typeof writeContract>[0]);
  };

  const handleClaimBet = (challengeId: number) => {
    writeContract({
      address: CONTRACT_ADDRESSES.BETTING,
      abi: BETTING_WRITE_ABI as unknown as readonly unknown[],
      functionName: "claimBet",
      args: [BigInt(challengeId)],
    });
  };

  const handleWithdraw = () => {
    writeContract({
      address: CONTRACT_ADDRESSES.BETTING,
      abi: BETTING_WRITE_ABI as unknown as readonly unknown[],
      functionName: "withdraw",
      args: [],
    });
  };

  const { data: pendingWithdrawalsWei } = useReadContract({
    address: CONTRACT_ADDRESSES.BETTING,
    abi: BETTING_READ_ABI as unknown as readonly unknown[],
    functionName: "pendingWithdrawals",
    args: address ? [address] : undefined,
  });
  const pendingWithdrawalsEth = pendingWithdrawalsWei != null ? formatEther(pendingWithdrawalsWei as bigint) : "0";
  const hasPendingWithdrawals = pendingWithdrawalsWei != null && (pendingWithdrawalsWei as bigint) > 0n;

  const startSetReadyFlow = (challengeId: number) => {
    LOG("SetReady flow start", { challengeId });
    setReadyChallengeId(challengeId);
    setReadyStep("pick");
    setReadyMoves(null);
  };

  const confirmSetReadyWithMoves = async (moves: number[]) => {
    if (readyChallengeId == null || (readyStep !== "pick" && readyStep !== "retry") || moves.length !== 10) return;
    LOG("Confirm SetReady moves", { challengeId: readyChallengeId, movesCount: moves.length });
    setReadyMoves(moves);
    setReadyStep("encrypt");
    showFlowToast("Locking your moves…", "loading");
    try {
      const encoded = encodeMoves(moves);
      LOG("Encoded moves", { encoded });

      // Find which cock is ours in this challenge
      const challenge = [...acceptedList, ...pendingList].find(c => c.challengeId === readyChallengeId);
      const cockId = challenge && address?.toLowerCase() === challenge.fighter1.toLowerCase()
        ? Number(challenge.cock1Id)
        : challenge ? Number(challenge.cock2Id) : 0;

      // Compute commitment locally (keccak256, no FHE needed)
      const { commitment, salt } = prepareCommit(readyChallengeId, cockId, encoded);
      LOG("Commitment computed", { commitment: commitment.slice(0, 12) + "…" });

      setReadyStep("tx");
      showFlowToast("Confirm in wallet…", "loading");
      writeContract({
        address: CONTRACT_ADDRESSES.ARENA,
        abi: CocksArenaABI as unknown as readonly unknown[],
        functionName: "setReady",
        args: [BigInt(readyChallengeId), commitment],
      });

      // After tx is sent, POST moves+salt to bot for assisted reveal
      // (fire-and-forget - the bot will reveal once both players have committed)
      try {
        const submitUrl = `${window.location.origin}/.netlify/functions/submit-moves`;
        fetch(submitUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ challengeId: readyChallengeId, cockId, moves: encoded, salt }),
          keepalive: true,
        }).then(r => r.json()).then(j => LOG("submit-moves result", j)).catch(e => LOG("submit-moves failed (will use manual reveal)", { error: String(e) }));
      } catch {
        // Non-critical: user can still manually reveal via localStorage backup
      }
    } catch (e) {
      showFlowToast(e instanceof Error ? e.message : "Commit failed", "error");
      setReadyStep("retry");
    }
  };

  const retryEncryption = () => {
    if (readyMoves && readyStep === "retry") {
      confirmSetReadyWithMoves(readyMoves);
    }
  };

  const cancelSetReadyFlow = () => {
    setReadyChallengeId(null);
    setReadyStep(null);
    setReadyMoves(null);
  };

  useEffect(() => {
    if (readyChallengeId != null && isTxSuccess && readyStep === "tx") {
      LOG("SetReady tx confirmed", { challengeId: readyChallengeId });
      showFlowToast("READY confirmed!", "success");
      refetchAll();
      cancelSetReadyFlow();
      triggerResolveCheck();
    }
  }, [isTxSuccess, readyChallengeId, readyStep, refetchAll, showFlowToast]);

  // Manual reveal fallback - if the bot fails, user can reveal their own moves from localStorage
  const handleManualReveal = async (c: ChallengeData) => {
    if (!address) return;
    const stored = getStoredCommit(c.challengeId);
    if (!stored) {
      showFlowToast("No stored moves found for this battle", "error");
      return;
    }
    LOG("Manual reveal", { challengeId: c.challengeId, cockId: stored.cockId });
    setResolveChallengeId(String(c.challengeId));
    setResolveStatus("resolve_tx");
    showFlowToast("Revealing your moves…", "loading");
    try {
      writeContract({
        address: CONTRACT_ADDRESSES.ARENA,
        abi: CocksArenaABI as unknown as readonly unknown[],
        functionName: "revealMoves",
        args: [BigInt(c.challengeId), BigInt(stored.cockId), stored.moves, stored.salt as `0x${string}`],
      });
    } catch (e) {
      setResolveError(e instanceof Error ? e.message : String(e));
      setResolveStatus("error");
      showFlowToast("Reveal failed", "error");
    }
  };

  // When manual reveal tx confirms, clean up
  useEffect(() => {
    if (!isTxSuccess || resolveStatus !== "resolve_tx" || !resolveChallengeId) return;
    setResolveStatus("done");
    clearStoredCommit(Number(resolveChallengeId));
    setResolveChallengeId("");
    showFlowToast("MOVES REVEALED!", "success");
    refetchAll();
    triggerResolveCheck();
  }, [isTxSuccess, resolveStatus, resolveChallengeId, refetchAll, showFlowToast, clearStoredCommit]);

  const isFighter = (c: ChallengeData) =>
    address && (c.fighter1.toLowerCase() === address.toLowerCase() || c.fighter2.toLowerCase() === address.toLowerCase());
  const canSetReady = (c: ChallengeData) =>
    isConnectedForActions && c.state === ChallengeState.Accepted && isFighter(c) && ((address === c.fighter1 && !c.fighter1Ready) || (address === c.fighter2 && !c.fighter2Ready));
  // Manual reveal fallback: show if user has stored moves for a committed challenge
  const canManualReveal = (c: ChallengeData) => {
    if (!isConnectedForActions || !address) return false;
    // Allow manual reveal during Committed state (both committed, awaiting reveals)
    if (c.state !== ChallengeState.HypePhase) return false;
    const stored = getStoredCommit(c.challengeId);
    return stored !== null;
  };

  return (
    <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] sunburst-bg relative overflow-hidden">
      <div className="scanlines"></div>
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 py-8 sm:py-12 space-y-10 sm:space-y-16 relative z-10">
        <div className="text-center">
          <h1 className="header-arcade italic text-[var(--accent-gold)] mb-2">THE ARENA</h1>
          <p className="text-[8px] uppercase tracking-[0.4em] text-[var(--text-muted)]">{IS_TESTNET ? "TESTNET - LIVE ON MANTLE" : "LIVE ON MANTLE"}</p>
        </div>

        {demoMode && (
          <div className="text-center mb-6 p-4 bg-[var(--bg-panel)] border-pixel border-[var(--accent-blue)]">
            <p className="text-[10px] uppercase tracking-widest text-[var(--accent-blue)]">DEMO MODE - TRANSACTIONS DISABLED</p>
          </div>
        )}

        {!isConnected && !demoMode && (
          <div className="text-center mb-6 p-4 bg-[var(--bg-panel)] border-pixel border-[var(--accent-gold)]">
            <p className="text-[10px] uppercase tracking-widest text-[var(--accent-gold)] animate-pulse">CONNECT WALLET - ACCEPT, BET, PICK MOVES, OR REVEAL WINNERS</p>
          </div>
        )}

        <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6">
            <div className="flex border-b-4 border-black">
              <button
                type="button"
                onClick={() => setArenaTab("battles")}
                className={`flex-1 sm:flex-none min-h-[44px] px-4 sm:px-6 py-3 text-[10px] font-black uppercase tracking-wider border-4 border-b-0 border-black -mb-0.5 transition-colors ${arenaTab === "battles" ? "bg-[var(--accent-gold)] text-black" : "bg-[var(--bg-panel)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"}`}
              >
                BATTLES
              </button>
              <button
                type="button"
                onClick={() => setArenaTab("claim")}
                className={`flex-1 sm:flex-none min-h-[44px] px-4 sm:px-6 py-3 text-[10px] font-black uppercase tracking-wider border-4 border-b-0 border-black border-l-0 -mb-0.5 transition-colors relative ${arenaTab === "claim" ? "bg-[var(--accent-gold)] text-black" : hasPendingWithdrawals ? "bg-[var(--bg-panel)] text-[var(--accent-gold)] animate-pulse border-[var(--accent-gold)]" : "bg-[var(--bg-panel)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"}`}
              >
                CLAIM
                {hasPendingWithdrawals && arenaTab !== "claim" && (
                  <span className="absolute -top-1.5 -right-1.5 w-3 h-3 bg-[var(--accent-gold)] border-2 border-black rounded-full animate-ping" />
                )}
              </button>
            </div>

            {arenaTab === "claim" ? (
              <ClaimTab
                canViewRewards={canViewRewards}
                pendingWithdrawalsEth={pendingWithdrawalsEth}
                hasPendingWithdrawals={hasPendingWithdrawals}
                completedList={claimableList}
                onWithdraw={handleWithdraw}
                onClaimBet={handleClaimBet}
                isWritePending={isWritePending}
                isTxWaiting={isTxWaiting}
                demoMode={demoMode}
              />
            ) : (
            <>
            <section className="panel-bevel p-4 sm:p-6 bg-[#0b0b0b] relative">
              <div className="absolute top-0 right-0 p-2 bg-[var(--accent-red)] border-l-4 border-b-4 border-black">
                <span className="text-[8px] font-black text-white italic animate-flicker">BETTING OPEN</span>
              </div>
              <div className="mb-5">
                <p className="text-[8px] text-[var(--text-muted)] uppercase tracking-[0.35em]">Current Matches</p>
                <h2 className="text-xl font-black text-white uppercase italic tracking-tighter">BATTLES</h2>
              </div>

              {/* Sub-filter chips */}
              <div className="flex gap-2 mb-4 flex-wrap">
                {(["all", "betting", "open", "ended"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => { setBattleFilter(f); setVisibleCount(10); }}
                    className={`px-3 py-1.5 text-[8px] font-black uppercase border-2 border-black transition-colors ${
                      battleFilter === f
                        ? "bg-[var(--accent-gold)] text-black"
                        : "bg-[var(--bg-panel)] text-[var(--text-muted)] hover:text-white"
                    }`}
                  >
                    {f === "all" ? "ALL" : f === "betting" ? "BETTING OPEN" : f === "open" ? "OPEN CHALLENGES" : "ENDED"}
                  </button>
                ))}
              </div>

              {hypeList.length === 0 && resolvingList.length === 0 && acceptedList.length === 0 && pendingList.length === 0 && completedList.length === 0 ? (
                <div className="space-y-3">
                  <div className="h-32 flex items-center justify-center border-4 border-dashed border-[var(--bg-light)] stripe-pattern">
                    <p className="text-[10px] text-[var(--text-muted)] uppercase tracking-widest italic">NO ACTIVE BATTLES</p>
                  </div>
                  {isConnected ? (
                    <NextStepBanner
                      step="2"
                      label="SEND A FIGHTER"
                      detail="Open The Club and send one of your cocks to fight"
                      href="/club"
                      accent="gold"
                    />
                  ) : (
                    <NextStepBanner
                      step="1"
                      label="MINT A FIGHTER"
                      detail="Create your NFT fighter to join the arena"
                      href="/mint"
                      accent="red"
                    />
                  )}
                </div>
              ) : (
                <div className="space-y-6">
                  {[...hypeList, ...acceptedList, ...pendingList, ...completedList]
                    .filter((c) => {
                      if (battleFilter === "betting") return c.state === ChallengeState.HypePhase;
                      if (battleFilter === "open") return c.state === ChallengeState.Pending;
                      if (battleFilter === "ended") return c.state === ChallengeState.Completed;
                      return true;
                    })
                    .slice(0, visibleCount)
                    .map((c) => {
                    const isHype = c.state === ChallengeState.HypePhase;
                    const isAccepted = c.state === ChallengeState.Accepted;
                    const isPending = c.state === ChallengeState.Pending;
                    const isCompleted = c.state === ChallengeState.Completed;
                    const badge = isHype ? "BETTING" : isAccepted ? "PREPARING" : isPending ? "OPEN" : isCompleted ? "ENDED" : "UNKNOWN";
                    const badgeColor = isHype ? "var(--accent-red)" : isAccepted ? "var(--accent-gold)" : isPending ? "var(--accent-blue)" : "#666";
                    const badgeIcon = isHype ? "/img/state-betting.png" : isAccepted ? "/img/state-preparing.png" : isPending ? "/img/state-open.png" : isCompleted ? "/img/state-complete.png" : "/img/state-revealing.png";
                    return (
                      <div
                        key={c.challengeId}
                        className={`panel-retro p-4 sm:p-5 border-4 ${isHype ? "battle-glow-live" : isAccepted ? "battle-glow-preparing" : "battle-glow-open"}`}
                      >
                        {/* Battle header */}
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-[9px] font-black text-[var(--text-muted)] uppercase tracking-wider">BATTLE #{c.challengeId}</span>
                          <span className="inline-flex items-center gap-1 px-3 py-1 text-[8px] font-black border-2 border-black" style={{ backgroundColor: badgeColor, color: isHype ? "#fff" : "#000" }}>
                            <img src={badgeIcon} alt="" className="w-5 h-5 image-pixelated" />
                            {badge}
                          </span>
                        </div>

                        {/* VS layout */}
                        {(() => {
                          // For completed battles, the cock whose fighter address != winner is burned.
                          // Used to render a "BURNED" overlay so users don't think the dead cock is alive.
                          const isCompleted = c.state === ChallengeState.Completed;
                          const cock1Burned = isCompleted && c.winner !== "0x0000000000000000000000000000000000000000" &&
                            c.winner.toLowerCase() !== c.fighter1.toLowerCase();
                          const cock2Burned = isCompleted && c.winner !== "0x0000000000000000000000000000000000000000" &&
                            c.winner.toLowerCase() !== c.fighter2.toLowerCase();
                          return (
                        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4 bg-black p-3 border-2 border-[#222] stage-floor">
                          <div className="flex flex-col items-center gap-1 fighter-enter-left">
                            <div className={`relative ${cock1Burned ? "opacity-50 grayscale" : ""}`}>
                              <CockImage tokenId={c.cock1Id} compact alt={`Cock #${c.cock1Id}`} />
                              {cock1Burned && (
                                <div className="absolute inset-0 flex items-center justify-center">
                                  <span className="bg-black/80 border-2 border-[var(--accent-red)] px-1.5 py-0.5 text-[7px] font-black uppercase text-[var(--accent-red)] tracking-wider shadow-[1px_1px_0_0_#000]">
                                    BURNED
                                  </span>
                                </div>
                              )}
                            </div>
                            <CockNameLabel tokenId={c.cock1Id} className={`text-[8px] font-black ${cock1Burned ? "text-[var(--text-muted)] line-through" : "text-[var(--accent-red)]"}`} />
                          </div>
                          <div className="flex flex-col items-center">
                            <img src="/img/vs-splash.png" alt="VS" className="w-12 h-8 sm:w-16 sm:h-12 image-pixelated object-contain" />
                          </div>
                          {isPending || c.cock2Id === 0n ? (
                            <div className="flex flex-col items-center gap-1 fighter-enter-right">
                              <div className="aspect-square w-16 h-16 sm:w-20 sm:h-20 border-4 border-dashed border-[var(--text-muted)] bg-[var(--bg-panel)] flex items-center justify-center flex-shrink-0 stripe-pattern overflow-hidden">
                                <img src="/img/empty-slot.png" alt="Waiting for challenger" className="w-full h-full object-contain image-pixelated opacity-60" />
                              </div>
                              <span className="text-[8px] font-black text-[var(--text-muted)]">WAITING</span>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center gap-1 fighter-enter-right">
                              <div className={`relative ${cock2Burned ? "opacity-50 grayscale" : ""}`}>
                                <CockImage tokenId={c.cock2Id} compact alt={`Cock #${c.cock2Id}`} />
                                {cock2Burned && (
                                  <div className="absolute inset-0 flex items-center justify-center">
                                    <span className="bg-black/80 border-2 border-[var(--accent-red)] px-1.5 py-0.5 text-[7px] font-black uppercase text-[var(--accent-red)] tracking-wider shadow-[1px_1px_0_0_#000]">
                                      BURNED
                                    </span>
                                  </div>
                                )}
                              </div>
                              <CockNameLabel tokenId={c.cock2Id} className={`text-[8px] font-black ${cock2Burned ? "text-[var(--text-muted)] line-through" : "text-[var(--accent-blue)]"}`} />
                            </div>
                          )}
                        </div>
                          );
                        })()}

                        {/* Actions row */}
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {!isCompleted && (
                            <Link
                              href={`/arena/${c.challengeId}`}
                              className="btn-retro btn-retro-gold min-h-[36px] px-3 py-1.5 text-[9px]"
                            >
                              VIEW
                            </Link>
                          )}
                          {isFighter(c) && (
                            <ShareToX
                              text={`CryptoCocks Battle #${c.challengeId} - ${String(c.cock1Id)} vs ${String(c.cock2Id)}. Join the fight.`}
                              url={battleUrl(c.challengeId)}
                              referrerAddress={address}
                              className="btn-retro min-h-[36px] px-3 py-1.5 text-[9px] text-white"
                            >
                              SHARE
                            </ShareToX>
                          )}
                        </div>

                        {isHype && (
                          <div className="mt-4 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-[10px] font-black text-[var(--accent-gold)] uppercase">
                                {hypeCountdown[c.challengeId] !== undefined && hypeCountdown[c.challengeId] > 0
                                  ? `STRIKE IN ${hypeCountdown[c.challengeId]}S`
                                  : "READY TO STRIKE"}
                              </p>
                            {canManualReveal(c) && (
                                <button
                                  type="button"
                                  onClick={() => handleManualReveal(c)}
                                  disabled={resolveStatus !== "idle" && resolveStatus !== "done" && resolveStatus !== "error"}
                                className="btn-retro min-h-[44px] text-[10px] animate-flicker"
                                >
                                  {resolveStatus === "resolve_tx" && Number(resolveChallengeId) === c.challengeId ? "REVEALING..." : "MANUAL REVEAL"}
                                </button>
                              )}
                            </div>
                            {hypeCountdown[c.challengeId] > 0 && (
                              <BettingPanel challengeId={c.challengeId} cock1Id={c.cock1Id} cock2Id={c.cock2Id} readOnly={!isConnectedForActions} />
                            )}
                          </div>
                        )}

                        {isAccepted && (
                          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                            <p className="text-[10px] text-[var(--text-muted)] uppercase"><CockNameLabel tokenId={c.cock1Id} /> VS <CockNameLabel tokenId={c.cock2Id} /></p>
                            {canSetReady(c) && readyChallengeId === c.challengeId && readyStep === "pick" ? (
                              <MoveInput
                                isPlayer1={address?.toLowerCase() === c.fighter1.toLowerCase()}
                                onConfirm={confirmSetReadyWithMoves}
                                onCancel={cancelSetReadyFlow}
                                disabled={false}
                              />
                            ) : canSetReady(c) && readyChallengeId === c.challengeId && readyStep === "retry" ? (
                              <div className="flex flex-col items-center gap-2 w-full">
                                <p className="text-[9px] font-black text-[var(--accent-red)] uppercase text-center">Commit failed - your moves are saved</p>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={retryEncryption}
                                    className="btn-retro btn-retro-gold min-h-[44px] text-[10px]"
                                  >
                                    RETRY
                                  </button>
                                  <button
                                    type="button"
                                    onClick={cancelSetReadyFlow}
                                    className="btn-retro min-h-[44px] text-[10px] bg-[var(--bg-panel)] text-[var(--text-muted)] border-2 border-[var(--text-muted)]"
                                  >
                                    CANCEL
                                  </button>
                                </div>
                              </div>
                            ) : canSetReady(c) ? (
                              <div className="flex items-center gap-2">
                                <HintButton title="Pick 10 moves on the 4×4 grid. Your moves stay secret until the battle resolves." />
                                <button
                                  type="button"
                                  onClick={() => startSetReadyFlow(c.challengeId)}
                                  disabled={readyChallengeId != null || isWritePending || isTxWaiting}
                                  className="btn-retro btn-retro-gold min-h-[44px] text-[10px]"
                                >
                                  {readyChallengeId === c.challengeId && (readyStep === "encrypt" || readyStep === "tx") ? "LOCKING…" : "PICK MOVES"}
                                </button>
                              </div>
                            ) : !isConnectedForActions ? (
                              <span className="text-[8px] font-black text-[var(--text-muted)] uppercase">{actionBlockedLabel}</span>
                            ) : (
                              <span className="text-[8px] font-black text-[var(--accent-gold)] uppercase animate-pulse">
                                {c.fighter1Ready && c.fighter2Ready ? "WAR STARTING…" : "WAITING FOR FIGHTERS"}
                              </span>
                            )}
                          </div>
                        )}

                        {isCompleted && (
                          <div className="mt-3 flex items-center justify-between gap-2">
                            <span className="text-[9px] text-[var(--text-muted)] uppercase font-black">BATTLE ENDED</span>
                            <Link
                              href={`/arena/${c.challengeId}`}
                              className="btn-retro btn-retro-gold min-h-[36px] px-4 py-1.5 text-[9px]"
                            >
                              VIEW REPLAY
                            </Link>
                          </div>
                        )}

                        {isPending && (
                          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                            <p className="text-[10px] font-black text-[var(--accent-red)] italic"><CockNameLabel tokenId={c.cock1Id} /> LOOKING FOR A SCRAP</p>
                            {!isConnectedForActions ? (
                              <span className="text-[8px] font-black text-[var(--text-muted)] uppercase">{actionBlockedLabel}</span>
                            ) : address && c.fighter1.toLowerCase() !== address.toLowerCase() ? (
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
                                <select
                                  value={acceptChallengeId === String(c.challengeId) ? acceptCockId : ""}
                                  onChange={(e) => {
                                    setAcceptChallengeId(String(c.challengeId));
                                    setAcceptCockId(e.target.value);
                                  }}
                                  disabled={demoMode}
                                  className="bg-[#1a1a1a] border-2 border-black text-[10px] font-black p-2 min-h-[44px] w-full sm:w-auto focus:border-[var(--accent-gold)] outline-none"
                                >
                                  <option value="">YOUR COCK...</option>
                                  {tokenIds.filter((id) => id !== c.cock1Id).map((id) => (
                                    <option key={String(id)} value={String(id)}>#{String(id)}</option>
                                  ))}
                                </select>
                                {acceptChallengeId === String(c.challengeId) && acceptCockId && (
                                  <>
                                    <span className="text-[8px] font-black text-[var(--accent-gold)]">
                                      {demoMode ? "DEMO STAKE"
                                        : acceptStakeQuery.isFetching
                                        ? "CALCULATING…"
                                        : acceptStakeQuery.data?.matched
                                          ? "STAKE MATCHED"
                                          : acceptStakeQuery.data?.valueEth
                                            ? `STAKE: ${acceptStakeQuery.data.valueEth} MNT`
                                            : "STAKE: - "}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={handleAcceptChallenge}
                                      disabled={demoMode || isWritePending || isTxWaiting || acceptStakeQuery.isFetching || !acceptStakeQuery.data}
                                      className="btn-retro min-h-[44px] text-[10px] py-2"
                                    >
                                      ACCEPT
                                    </button>
                                  </>
                                )}
                              </div>
                            ) : (
                              <span className="text-[8px] font-black text-[var(--text-muted)] uppercase">YOUR CHALLENGE</span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {/* Load more pagination */}
                  {(() => {
                    const allFiltered = [...hypeList, ...acceptedList, ...pendingList, ...completedList].filter((c) => {
                      if (battleFilter === "betting") return c.state === ChallengeState.HypePhase;
                      if (battleFilter === "open") return c.state === ChallengeState.Pending;
                      if (battleFilter === "ended") return c.state === ChallengeState.Completed;
                      return true;
                    });
                    return allFiltered.length > visibleCount ? (
                      <button
                        type="button"
                        onClick={() => setVisibleCount((n) => n + 10)}
                        className="btn-retro w-full min-h-[44px] py-3 text-[10px] tracking-wider mt-4"
                        style={{ backgroundColor: "var(--bg-panel)", color: "var(--text-secondary)" }}
                      >
                        LOAD MORE ({allFiltered.length - visibleCount} remaining)
                      </button>
                    ) : null;
                  })()}
                </div>
              )}
            </section>
            </>
            )}
        </div>
      </main>
    </div>
  );
}
