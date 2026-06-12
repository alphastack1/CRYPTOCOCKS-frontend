"use client";

import { useMemo, useState, useEffect } from "react";
import { useAccount, usePublicClient, useReadContract } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { formatEther } from "viem";
import { CONTRACT_ADDRESSES, NO_COLLISION_TURN } from "@/config/contracts";
import { CocksArenaABI, BETTING_READ_ABI } from "@/abis";
import { CockImage } from "@/components/CockImage";
import { ShareToX } from "@/components/ShareToX";
import { ExplorerLink } from "@/components/ExplorerLink";
import { BattleViewer } from "@/components/BattleViewer";
import { BettingPanel } from "@/components/BettingPanel";
import { decodeMoves, encodeMoves, type Move } from "@/lib/move-encoding";
import { CockNameLabel } from "@/components/CockNameLabel";
import { useCockName, cockLabel } from "@/hooks/useCockName";
import Link from "next/link";

const BetPlacedEvent = {
  type: "event" as const,
  name: "BetPlaced",
  inputs: [
    { name: "challengeId", type: "uint256", indexed: true },
    { name: "bettor", type: "address", indexed: true },
    { name: "outcome", type: "uint8", indexed: false },
    { name: "amount", type: "uint256", indexed: false },
  ],
};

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
};

const ChallengeState = {
  Pending: 1,
  Accepted: 2,
  HypePhase: 3,
  Resolving: 4,
  Completed: 5,
} as const;

/**
 * Battle detail component.
 *
 * `embedded` prop: when true, hide the redundant chrome that SceneBattle
 *  already renders above (the title strip, BACK button, hero VS stage,
 *  status panel, and the action banner). The new game shell wraps this
 *  inside its "Show details" drawer, so anything duplicated up-stage just
 *  reads as noise. We keep the bet panel, replay viewer, claim section,
 *  and history rows since those aren't in SceneBattle yet.
 */
export function BattleDetailContent({ challengeId, referrer, embedded = false }: { challengeId: number; referrer?: string; embedded?: boolean }) {
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient();
  const [demoMode, setDemoMode] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setDemoMode(window.localStorage.getItem("demoMode") === "1");
  }, []);

  const demoChallenge = useMemo(
    () => ({
      cock1Id: 2n,
      cock2Id: 3n,
      fighter1: "0x0000000000000000000000000000000000000001" as `0x${string}`,
      fighter2: "0x0000000000000000000000000000000000000002" as `0x${string}`,
      state: 3,
      fighter1Ready: true,
      fighter2Ready: true,
      hypeEndsAt: 0n,
    }),
    []
  );

  const { data: challenge, isLoading } = useQuery({
    queryKey: ["challenge", publicClient?.chain?.id, challengeId],
    queryFn: async () => {
      if (!publicClient) return null;
      // The on-chain `challenges` struct has 16 fields. The fields we need
      // sit at the END of the tuple, not the middle - the legacy positional
      // destructuring here read index 6 for `state` (and 7/8 for ready flags),
      // which happened to be middle "unknown" fields, so an OPEN battle was
      // mis-classified as "BATTLE COMPLETE". useBattleData.ts uses the
      // correct indices (10/11/12/13/14/15) - mirror that exactly.
      const c = (await publicClient.readContract({
        address: CONTRACT_ADDRESSES.ARENA,
        abi: CocksArenaABI as unknown as readonly unknown[],
        functionName: "challenges",
        args: [BigInt(challengeId)],
      })) as readonly [
        bigint, bigint, `0x${string}`, `0x${string}`,
        unknown, unknown, unknown, unknown, unknown, unknown,
        number, boolean, boolean, bigint, bigint, `0x${string}`
      ];
      return {
        cock1Id:        c[0],
        cock2Id:        c[1],
        fighter1:       c[2],
        fighter2:       c[3],
        state:          c[10] as number,
        fighter1Ready:  c[11] as boolean,
        fighter2Ready:  c[12] as boolean,
        hypeEndsAt:     c[13] as bigint,
      };
    },
    enabled: Boolean(publicClient && challengeId >= 0 && !demoMode),
    staleTime: 30_000,
  });

  const { data: pool } = useReadContract({
    address: CONTRACT_ADDRESSES.BETTING,
    abi: BETTING_READ_ABI as unknown as readonly unknown[],
    functionName: "pools",
    args: [BigInt(challengeId)],
  });

  const totalPoolEth = useMemo(() => {
    if (!pool) return "0";
    const total = (pool as any)[3] + (pool as any)[4];
    return parseFloat(formatEther(total)).toFixed(4);
  }, [pool]);

  const poolSplit = useMemo(() => {
    if (!pool) return { on1: "0", on2: "0", pct1: 50, pct2: 50 };
    const betsOn1 = (pool as any)[3] as bigint;
    const betsOn2 = (pool as any)[4] as bigint;
    const total = Number(betsOn1) + Number(betsOn2);
    return {
      on1: parseFloat(formatEther(betsOn1)).toFixed(4),
      on2: parseFloat(formatEther(betsOn2)).toFixed(4),
      pct1: total > 0 ? (Number(betsOn1) / total) * 100 : 50,
      pct2: total > 0 ? (Number(betsOn2) / total) * 100 : 50,
    };
  }, [pool]);

  const effectiveChallenge = demoMode ? demoChallenge : challenge;
  const cock1NameStr = useCockName(effectiveChallenge?.cock1Id);
  const cock2NameStr = useCockName(effectiveChallenge?.cock2Id && effectiveChallenge.cock2Id !== 0n ? effectiveChallenge.cock2Id : undefined);

  // Used to decide whether to render the second "dive into cock2" button.
  const hasBothCocks = Boolean(effectiveChallenge?.cock2Id && effectiveChallenge.cock2Id !== 0n);
  const isFighter = useMemo(() => {
    if (!address || !effectiveChallenge) return false;
    return (
      effectiveChallenge.fighter1?.toLowerCase?.() === address.toLowerCase() ||
      effectiveChallenge.fighter2?.toLowerCase?.() === address.toLowerCase()
    );
  }, [address, effectiveChallenge]);

  const { data: hasBet } = useQuery({
    queryKey: ["hasBet", publicClient?.chain?.id, challengeId, address],
    queryFn: async () => {
      if (!publicClient || !address) return false;
      // Public RPCs reject "earliest" -> "latest" log scans with HTTP 500
      // (the range is millions of blocks). Walk back in 50k-block chunks,
      // same pattern as the gridReveal query below. ~1M block lookback
      // covers about 23 days on Mantle Sepolia - plenty for active bets.
      const latestBlock = await publicClient.getBlockNumber();
      const CHUNK = 50_000n;
      const MAX_LOOKBACK = 1_000_000n;
      const lowestBlock = latestBlock > MAX_LOOKBACK ? latestBlock - MAX_LOOKBACK : 0n;
      let toBlock = latestBlock;
      while (toBlock >= lowestBlock) {
        const fromBlock = toBlock > CHUNK ? toBlock - CHUNK : 0n;
        try {
          const logs = await publicClient.getLogs({
            address: CONTRACT_ADDRESSES.BETTING,
            event: BetPlacedEvent,
            args: { challengeId: BigInt(challengeId), bettor: address as `0x${string}` },
            fromBlock,
            toBlock,
          });
          if (logs.length > 0) return true;
        } catch {
          // RPC rejected this window - skip
        }
        if (fromBlock === 0n) break;
        toBlock = fromBlock - 1n;
      }
      return false;
    },
    enabled: Boolean(publicClient && address && !demoMode),
    staleTime: 60_000,
  });

  // Fetch GridBattleRevealed in chunked windows. Public RPCs (Mantle official,
  // drpc) reject queries that scan the full chain ("earliest" → "latest") with
  // 413 / timeout. We walk back in 50k-block windows until we find the event
  // or exhaust the lookback budget (~1M blocks ≈ 23 days on Mantle Sepolia).
  const { data: gridReveal, isLoading: isGridRevealLoading } = useQuery({
    queryKey: ["battleGridReveal", publicClient?.chain?.id, challengeId],
    queryFn: async () => {
      if (!publicClient) return null;
      const latestBlock = await publicClient.getBlockNumber();
      const CHUNK = 50_000n;
      const MAX_LOOKBACK = 1_000_000n;
      let toBlock = latestBlock;
      const lowestBlock = latestBlock > MAX_LOOKBACK ? latestBlock - MAX_LOOKBACK : 0n;
      while (toBlock >= lowestBlock) {
        const fromBlock = toBlock > CHUNK ? toBlock - CHUNK : 0n;
        try {
          const logs = await publicClient.getLogs({
            address: CONTRACT_ADDRESSES.ARENA,
            event: GridBattleRevealedEvent,
            args: { challengeId: BigInt(challengeId) },
            fromBlock,
            toBlock,
          });
          if (logs.length > 0) {
            const latest = logs.reduce((best, log) => {
              if (!best) return log;
              if (log.blockNumber > best.blockNumber) return log;
              if (log.blockNumber === best.blockNumber && log.logIndex > best.logIndex) return log;
              return best;
            }, null as (typeof logs)[number] | null);
            if (latest) {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const args = latest.args as any;
              return {
                player1Moves: Number(args.player1Moves),
                player2Moves: Number(args.player2Moves),
                winnerTurn: Number(args.winnerTurn),
                winner: Number(args.winner),
              };
            }
          }
        } catch {
          // RPC rejected this window — skip and try the next-earlier chunk
        }
        if (fromBlock === 0n) break;
        toBlock = fromBlock - 1n;
      }
      return null;
    },
    enabled: Boolean(publicClient && !demoMode),
    staleTime: 60_000,
    retry: 1,
  });

  const demoGridReveal = useMemo(() => {
    if (!demoMode) return null;
    const p1 = encodeMoves([3, 3, 1, 1, 1, 4, 2, 2, 4, 4]);
    const p2 = encodeMoves([2, 2, 0, 0, 0, 4, 3, 3, 4, 4]);
    return { player1Moves: p1, player2Moves: p2, winnerTurn: 6, winner: 1 };
  }, [demoMode]);

  const effectiveGridReveal = demoMode ? demoGridReveal : gridReveal;
  const decodedMoves = useMemo(() => {
    if (!effectiveGridReveal) return null;
    return {
      p1: decodeMoves(effectiveGridReveal.player1Moves) as Move[],
      p2: decodeMoves(effectiveGridReveal.player2Moves) as Move[],
    };
  }, [effectiveGridReveal]);

  const canShare = Boolean(isFighter || hasBet);
  const shareUrl = typeof window !== "undefined" ? `${window.location.origin}/arena/${challengeId}` : `/arena/${challengeId}`;
  const ogImageUrl = typeof window !== "undefined" ? `${window.location.origin}/api/og?challengeId=${challengeId}&v=3` : `/api/og?challengeId=${challengeId}&v=3`;
  const [copied, setCopied] = useState(false);
  const [cardImageError, setCardImageError] = useState(false);
  const [showExplorer, setShowExplorer] = useState(false);
  const [hypeCountdown, setHypeCountdown] = useState(0);

  // Hype countdown timer
  useEffect(() => {
    if (!effectiveChallenge || effectiveChallenge.state !== ChallengeState.HypePhase) return;
    const interval = setInterval(() => {
      const now = Math.floor(Date.now() / 1000);
      const end = Number(effectiveChallenge.hypeEndsAt);
      setHypeCountdown(end > now ? end - now : 0);
    }, 1000);
    return () => clearInterval(interval);
  }, [effectiveChallenge]);
  const copyLink = () => {
    if (typeof navigator === "undefined") return;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {
      setCopied(false);
    });
  };

  const statusInfo = useMemo(() => {
    if (demoMode) {
      return {
        phase: "AFTER",
        headline: "REPLAY READY",
        detail: "Demo replay is active. No wallet needed.",
      };
    }
    if (!effectiveChallenge) {
      return { phase: "UNKNOWN", headline: "LOADING", detail: "Fetching battle state." };
    }
    if (effectiveChallenge.state === ChallengeState.Pending) {
      return { phase: "BEFORE", headline: "WAITING FOR OPPONENT", detail: "Share the arena link so someone can accept." };
    }
    if (effectiveChallenge.state === ChallengeState.Accepted) {
      return { phase: "BEFORE", headline: "PICKING MOVES", detail: "Both fighters are choosing their secret moves." };
    }
    if (effectiveChallenge.state === ChallengeState.HypePhase) {
      return { phase: "DURING", headline: "BETTING OPEN", detail: "Place bets before the timer ends." };
    }
    if (effectiveChallenge.state === ChallengeState.Resolving) {
      return { phase: "DURING", headline: "REVEALING WINNER", detail: "Revealing moves and finalizing battle." };
    }
    return { phase: "AFTER", headline: "BATTLE COMPLETE", detail: "Replay and winnings are ready." };
  }, [demoMode, effectiveChallenge]);

  // Compute action banner content based on state - MUST be before early returns (React hooks ordering)
  const actionBanner = useMemo(() => {
    if (demoMode) return null;
    if (!effectiveChallenge) return null;

    const state = effectiveChallenge.state;
    if (state === ChallengeState.Pending) {
      if (isFighter) {
        return { text: "SHARE THIS BATTLE TO FIND AN OPPONENT", accent: "var(--accent-gold)", showCopy: true };
      }
      return { text: "WAITING FOR OPPONENT", accent: "var(--text-muted)", showCopy: false };
    }
    if (state === ChallengeState.Accepted) {
      if (isFighter) {
        return { text: "PICK YOUR MOVES IN THE ARENA", accent: "var(--accent-gold)", href: "/arena" };
      }
      return { text: "FIGHTERS ARE PREPARING - BETTING OPENS SOON", accent: "var(--text-muted)", showCopy: false };
    }
    if (state === ChallengeState.HypePhase) {
      if (hypeCountdown > 0) {
        return { text: `BET NOW - ${hypeCountdown}s LEFT`, accent: "var(--accent-red)", pulsing: true };
      }
      return { text: "REVEAL THE WINNER", accent: "var(--accent-gold)", showCopy: false };
    }
    if (state === ChallengeState.Resolving) {
      return { text: "REVEALING WINNER...", accent: "var(--accent-gold)", showCopy: false };
    }
    if (state === ChallengeState.Completed) {
      const winnerNum = effectiveGridReveal?.winner;
      return { text: winnerNum ? `BATTLE OVER - FIGHTER ${winnerNum} WINS` : "BATTLE COMPLETE", accent: "var(--accent-gold)", showCopy: false };
    }
    return null;
  }, [demoMode, effectiveChallenge, isFighter, hypeCountdown, effectiveGridReveal]);

  const isHypePhase = effectiveChallenge?.state === ChallengeState.HypePhase;
  const isCompleted = effectiveChallenge?.state === ChallengeState.Completed;
  const isResolvingOrCompleted = isCompleted || effectiveChallenge?.state === ChallengeState.Resolving;

  const isValidId = Number.isInteger(challengeId) && challengeId >= 0;
  if (!isValidId) {
    return (
      <div className="panel-retro p-8 text-center">
        <p className="text-[10px] uppercase tracking-widest text-[var(--text-muted)] mb-4">BATTLE NOT FOUND</p>
        <Link href="/arena" className="btn-retro btn-retro-gold text-[10px]">BACK TO ARENA</Link>
      </div>
    );
  }
  if (isLoading || (!effectiveChallenge && !demoMode)) {
    return (
      <div className="panel-retro p-8 text-center">
        <p className="text-[10px] uppercase tracking-[0.5em] text-[var(--accent-gold)] animate-pulse">LOADING BATTLE...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ═══ PRIMARY ACTION BANNER ═══ (hidden in embedded mode — the
            SceneBattle ActionPanel already drives the primary action.) */}
      {!embedded && actionBanner && (
        <div
          className={`panel-retro p-4 sm:p-5 border-4 border-black text-center ${actionBanner.pulsing ? "animate-pulse" : ""}`}
          style={{ borderColor: actionBanner.accent }}
        >
          <p className="text-[12px] sm:text-sm font-black uppercase tracking-wider" style={{ color: actionBanner.accent }}>
            {actionBanner.text}
          </p>
          <div className="flex justify-center gap-2 mt-3">
            {actionBanner.showCopy && (
              <button type="button" onClick={copyLink} className="btn-retro btn-retro-gold min-h-[36px] px-4 py-1.5 text-[9px]">
                {copied ? "COPIED!" : "COPY LINK"}
              </button>
            )}
            {actionBanner.href && (
              <Link href={actionBanner.href} className="btn-retro btn-retro-gold min-h-[36px] px-4 py-1.5 text-[9px]">
                GO TO ARENA
              </Link>
            )}
          </div>
        </div>
      )}

      {/* ═══ HERO VS SECTION ═══ (hidden in embedded mode — SceneBattle's
            PhaseStrip + FightStage + StatusLine already render this part.) */}
      {!embedded && (
      <div className="panel-bevel p-5 sm:p-7 corner-deco">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <p className="text-[8px] text-[var(--text-muted)] uppercase tracking-[0.35em]">Versus</p>
            <h1 className="header-arcade italic text-[var(--accent-gold)]">BATTLE #{challengeId}</h1>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/arena" className="btn-retro btn-retro-gold min-h-[36px] px-3 py-1.5 text-[9px]">
              BACK
            </Link>
            {canShare && !demoMode && (
              <ShareToX
                text={
                  effectiveChallenge?.cock2Id && effectiveChallenge.cock2Id !== 0n
                    ? `CryptoCocks Battle #${challengeId} - ${cockLabel(effectiveChallenge.cock1Id, cock1NameStr)} vs ${cockLabel(effectiveChallenge.cock2Id, cock2NameStr)}.`
                    : `CryptoCocks Battle #${challengeId} - ${cockLabel(effectiveChallenge?.cock1Id ?? 0n, cock1NameStr)} looking for an opponent!`
                }
                url={shareUrl}
                referrerAddress={address}
                className="btn-retro min-h-[36px] px-3 py-1.5 text-[9px] text-white"
              >
                SHARE
              </ShareToX>
            )}
          </div>
        </div>
        {demoMode && (
          <div className="mb-4 text-[8px] uppercase tracking-[0.35em] text-[var(--accent-blue)]">
            DEMO REPLAY ACTIVE
          </div>
        )}

        {/* VS Stage */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6 bg-black p-4 sm:p-6 border-2 border-[#222] stage-floor mb-4">
          <div className="fighter-enter-left flex flex-col items-center gap-2">
            <CockImage tokenId={effectiveChallenge?.cock1Id ?? 0n} compact alt={`Cock #${effectiveChallenge?.cock1Id ?? 0n}`} />
            <div className="text-center flex flex-col items-center gap-1">
              <CockNameLabel tokenId={effectiveChallenge?.cock1Id ?? 0n} className="text-[9px] font-black text-[var(--accent-red)]" />
              <p className="text-[7px] font-black uppercase" style={{ color: effectiveChallenge?.fighter1Ready ? "var(--accent-gold)" : "var(--text-muted)" }}>
                {effectiveChallenge?.fighter1Ready ? "READY" : "WAITING"}
              </p>
            </div>
          </div>
          <span className="vs-impact text-2xl sm:text-4xl font-black text-white italic">VS</span>
          {effectiveChallenge?.cock2Id && effectiveChallenge.cock2Id !== 0n ? (
            <div className="fighter-enter-right flex flex-col items-center gap-2">
              <CockImage tokenId={effectiveChallenge.cock2Id} compact alt={`Cock #${effectiveChallenge.cock2Id}`} />
              <div className="text-center flex flex-col items-center gap-1">
                <CockNameLabel tokenId={effectiveChallenge.cock2Id} className="text-[9px] font-black text-[var(--accent-blue)]" />
                <p className="text-[7px] font-black uppercase" style={{ color: effectiveChallenge?.fighter2Ready ? "var(--accent-gold)" : "var(--text-muted)" }}>
                  {effectiveChallenge?.fighter2Ready ? "READY" : "WAITING"}
                </p>
              </div>
            </div>
          ) : (
            <div className="fighter-enter-right flex flex-col items-center gap-2">
              <div className="aspect-square w-16 h-16 sm:w-20 sm:h-20 border-4 border-dashed border-[var(--text-muted)] bg-[var(--bg-panel)] flex items-center justify-center stripe-pattern">
                <span className="text-2xl text-[var(--text-muted)] animate-pulse">?</span>
              </div>
              <div className="text-center">
                <p className="text-[9px] font-black text-[var(--text-muted)]">OPEN SLOT</p>
                <p className="text-[7px] font-black uppercase text-[var(--text-muted)]">WAITING</p>
              </div>
            </div>
          )}
        </div>

        {/* Status */}
        <div className="panel-inset p-3 mb-3">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[8px] font-black text-[var(--text-muted)] uppercase">STATUS</span>
            <span className="chip-status bg-[var(--accent-gold)] text-black">{statusInfo.phase}</span>
          </div>
          <p className="text-[10px] font-black text-white uppercase">{statusInfo.headline}</p>
          <p className="text-[8px] text-[var(--text-muted)] uppercase mt-0.5">{statusInfo.detail}</p>
        </div>

        {/* Explorer - collapsible */}
        <button
          type="button"
          onClick={() => setShowExplorer((v) => !v)}
          className="text-[8px] font-black text-[var(--text-muted)] uppercase tracking-wider hover:text-white transition-colors"
        >
          DETAILS {showExplorer ? "▲" : "▼"}
        </button>
        {showExplorer && (
          <div className="panel-inset p-3 mt-2">
            <div className="flex flex-wrap gap-2">
              <ExplorerLink kind="address" value={CONTRACT_ADDRESSES.ARENA} label="ARENA" />
              <ExplorerLink kind="token" value={String(effectiveChallenge?.cock1Id ?? 0n)} tokenContract={CONTRACT_ADDRESSES.NFT} label={`#${String(effectiveChallenge?.cock1Id ?? 0n)}`} />
              {effectiveChallenge?.cock2Id && effectiveChallenge.cock2Id !== 0n && (
                <ExplorerLink kind="token" value={String(effectiveChallenge.cock2Id)} tokenContract={CONTRACT_ADDRESSES.NFT} label={`#${String(effectiveChallenge.cock2Id)}`} />
              )}
            </div>
          </div>
        )}
      </div>
      )}

      {/* ═══ INLINE BETTING PANEL (during HypePhase) ═══ */}
      {isHypePhase && effectiveChallenge && !demoMode && (
        <BettingPanel
          challengeId={challengeId}
          cock1Id={effectiveChallenge.cock1Id}
          cock2Id={effectiveChallenge.cock2Id}
          readOnly={!isConnected}
          referrer={referrer}
        />
      )}

      {/* ═══ DIVE INTO A COCK (links to per-cock hub for stats / care / chat) ═══ */}
      {effectiveChallenge && (
        <div className="panel-inset p-3 sm:p-4 flex flex-wrap items-center justify-center gap-2 sm:gap-3 text-[9px] uppercase tracking-wider">
          <span className="text-[var(--text-muted)] font-black">DIVE IN:</span>
          <Link
            href={`/cock/${String(effectiveChallenge.cock1Id)}`}
            className="btn-retro min-h-[36px] px-3 py-1.5 text-[9px] flex items-center gap-1"
            style={{ backgroundColor: "var(--accent-red)" }}
          >
            <CockNameLabel tokenId={effectiveChallenge.cock1Id} className="text-[9px] font-black text-white" /> →
          </Link>
          {hasBothCocks && (
            <Link
              href={`/cock/${String(effectiveChallenge.cock2Id)}`}
              className="btn-retro min-h-[36px] px-3 py-1.5 text-[9px] flex items-center gap-1"
              style={{ backgroundColor: "var(--accent-blue)" }}
            >
              <CockNameLabel tokenId={effectiveChallenge.cock2Id} className="text-[9px] font-black text-white" /> →
            </Link>
          )}
        </div>
      )}

      {/* ═══ BATTLE GRID VIEWER ═══ */}
      <div className="panel-bevel p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <p className="text-[8px] text-[var(--text-muted)] uppercase tracking-[0.35em]">Battle Grid</p>
            <h2 className="text-lg font-black uppercase italic text-white">VIEWER</h2>
          </div>
          <span className={`chip-status text-white ${effectiveGridReveal ? "bg-green-600" : isResolvingOrCompleted ? "bg-[var(--accent-gold)] animate-pulse" : "bg-[var(--text-muted)]"}`}>
            {effectiveGridReveal ? "REPLAY" : isResolvingOrCompleted ? "LOADING" : "HIDDEN"}
          </span>
        </div>
        {decodedMoves && effectiveGridReveal ? (
          <BattleViewer player1Moves={decodedMoves.p1} player2Moves={decodedMoves.p2} winnerTurn={effectiveGridReveal.winnerTurn} cock1Id={effectiveChallenge?.cock1Id} cock2Id={effectiveChallenge?.cock2Id} />
        ) : isResolvingOrCompleted ? (
          <div className="panel-inset p-6 flex flex-col items-center gap-3">
            <img src="/img/loading-egg.gif" alt="" className="w-12 h-12 image-pixelated" />
            <p className="text-[10px] text-[var(--accent-gold)] uppercase tracking-[0.5em] animate-pulse">LOADING REPLAY...</p>
            <p className="text-[8px] text-[var(--text-muted)] uppercase">Fetching battle moves from chain</p>
          </div>
        ) : (
          <div className="panel-inset p-4 text-center stripe-pattern">
            <p className="text-[10px] text-[var(--text-muted)] uppercase italic mb-1">Moves are secret until resolved</p>
            <p className="text-[8px] text-[var(--text-muted)] uppercase">Betting ends <span className="next-step-arrow">→</span> REVEAL WINNER</p>
          </div>
        )}
      </div>

      {/* ═══ BETTING + RESULT (2-col compact) ═══ */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Betting Pool */}
        <div className="panel-bevel p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[11px] font-black uppercase italic text-white">BETTING POOL</h2>
            <span className="chip-status bg-[var(--accent-gold)] text-black">{demoMode ? "0.012 MNT" : `${totalPoolEth} MNT`}</span>
          </div>
          {/* Fighter pool split bar */}
          <div className="panel-inset p-3 mb-2">
            <div className="flex items-center gap-1 mb-1.5">
              <CockNameLabel tokenId={effectiveChallenge?.cock1Id ?? 0n} className="text-[8px] font-black text-[var(--accent-red)] uppercase" />
              <span className="text-[7px] text-[var(--text-muted)]">vs</span>
              {effectiveChallenge?.cock2Id && effectiveChallenge.cock2Id !== 0n ? (
                <CockNameLabel tokenId={effectiveChallenge.cock2Id} className="text-[8px] font-black text-[var(--accent-blue)] uppercase ml-auto" />
              ) : (
                <span className="text-[8px] font-black text-[var(--accent-blue)] uppercase ml-auto">?</span>
              )}
            </div>
            <div className="h-4 flex overflow-hidden border-2 border-black bg-[#111]">
              <div
                className="h-full bg-[var(--accent-red)] transition-all duration-500"
                style={{ width: `${poolSplit.pct1}%` }}
              />
              <div
                className="h-full bg-[var(--accent-blue)] transition-all duration-500"
                style={{ width: `${poolSplit.pct2}%` }}
              />
            </div>
            <div className="flex items-center justify-between mt-1">
              <span className="text-[7px] font-black text-[var(--accent-red)]">{poolSplit.on1} MNT ({Math.round(poolSplit.pct1)}%)</span>
              <span className="text-[7px] font-black text-[var(--accent-blue)]">{poolSplit.on2} MNT ({Math.round(poolSplit.pct2)}%)</span>
            </div>
          </div>
          <p className="text-[8px] text-[var(--text-muted)] uppercase">
            {demoMode ? "Demo pool" : isHypePhase ? "Bet above while time remains" : isConnected ? "Betting is closed" : "Connect wallet to bet"}
          </p>
        </div>

        {/* Battle Result */}
        <div className="panel-bevel p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-[11px] font-black uppercase italic text-white">RESULT</h2>
            <span className={`chip-status text-white ${effectiveGridReveal ? "bg-[var(--accent-red)]" : "bg-[var(--text-muted)]"}`}>
              {effectiveGridReveal ? "FINAL" : "PENDING"}
            </span>
          </div>
          {!effectiveGridReveal ? (
            <div className="panel-inset p-3 text-center stripe-pattern">
              <p className="text-[9px] text-[var(--text-muted)] uppercase italic">Awaiting resolution</p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="panel-inset p-2.5 flex justify-between items-center">
                <span className="text-[9px] text-white font-black">WINNER</span>
                <span className="text-[10px] text-[var(--accent-gold)] font-black">
                  FIGHTER {effectiveGridReveal.winner}
                </span>
              </div>
              <div className="panel-inset p-2.5 flex justify-between items-center">
                <span className="text-[9px] text-white font-black">COLLISION</span>
                <span className="text-[10px] text-[var(--accent-gold)] font-black">
                  {effectiveGridReveal.winnerTurn === NO_COLLISION_TURN ? "COIN FLIP" : `TURN ${effectiveGridReveal.winnerTurn + 1}`}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ═══ SHARE + OG CARD - only after completion ═══ */}
      {isCompleted && (
        <div className="panel-bevel p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-[11px] font-black uppercase italic text-white">SHARE CARD</h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={copyLink}
                className="btn-retro btn-retro-gold min-h-[36px] px-3 py-1.5 text-[9px]"
              >
                {copied ? "COPIED!" : "COPY LINK"}
              </button>
              <ShareToX
                text={`CryptoCocks Battle #${challengeId} - ${cockLabel(effectiveChallenge?.cock1Id ?? 0n, cock1NameStr)} vs ${cockLabel(effectiveChallenge?.cock2Id ?? 0n, cock2NameStr)}.`}
                url={shareUrl}
                referrerAddress={address}
                className="inline-flex"
              >
                <span className="btn-retro min-h-[36px] px-3 py-1.5 text-[9px] flex items-center justify-center">
                  SHARE TO X
                </span>
              </ShareToX>
              <a
                href={ogImageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-retro min-h-[36px] px-3 py-1.5 text-[9px] flex items-center justify-center"
                style={{ backgroundColor: "var(--accent-blue)", color: "#fff" }}
              >
                DOWNLOAD
              </a>
            </div>
          </div>
          <div className="border-4 border-black bg-black overflow-hidden flex items-center justify-center" style={{ minHeight: "160px" }}>
            {cardImageError ? (
              <div className="p-4 text-center">
                <p className="text-[9px] uppercase text-[var(--text-muted)] mb-1">Preview unavailable locally</p>
                <p className="text-[7px] text-[var(--text-muted)]">Use DOWNLOAD or share on a deployed URL.</p>
              </div>
            ) : (
              <img
                src={ogImageUrl}
                alt={`Battle #${challengeId} share card`}
                className="w-full h-auto object-cover image-pixelated"
                width={600}
                height={315}
                onError={() => setCardImageError(true)}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
