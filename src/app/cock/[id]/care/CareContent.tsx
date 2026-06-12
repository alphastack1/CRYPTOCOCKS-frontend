"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useAccount, usePublicClient, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Navbar } from "@/components/Navbar";
import { CONTRACT_ADDRESSES } from "@/config/contracts";
import { STALE_TIME_MS } from "@/config/app-config";
import { NFT_READ_ABI, CARE_READ_ABI, CARE_WRITE_ABI } from "@/abis";
import { CockImage } from "@/components/CockImage";
import { CockNameLabel } from "@/components/CockNameLabel";
import { useToast } from "@/components/ToastProvider";
import { HintButton } from "@/components/HintButton";
import { friendlyError } from "@/lib/friendly-error";
import { useCockName } from "@/hooks/useCockName";

const LOG = (msg: string, data?: Record<string, unknown>) => {
  if (typeof window === "undefined") return;
  console.log(`[CRYPTOCOCKS] Care ${msg}`, data ?? "");
};

type Action = 0 | 1 | 2; // 0=FEED, 1=GROOM, 2=TRAIN
type Rps = 0 | 1 | 2;    // 0=ROCK, 1=PAPER, 2=SCISSORS

const ACTION_META: Record<Action, { label: string; verb: string; stat: "energy" | "mood" | "grit"; color: string; emoji: string }> = {
  0: { label: "FEED",  verb: "Feeding",  stat: "energy", color: "var(--accent-gold)", emoji: "🌽" },
  1: { label: "GROOM", verb: "Grooming", stat: "mood",   color: "var(--accent-blue)", emoji: "✨" },
  2: { label: "TRAIN", verb: "Training", stat: "grit",   color: "var(--accent-red)",  emoji: "💪" },
};

const RPS_META: Record<Rps, { label: string; glyph: string }> = {
  0: { label: "ROCK",     glyph: "✊" },
  1: { label: "PAPER",    glyph: "✋" },
  2: { label: "SCISSORS", glyph: "✌" },
};

function StatBar({
  label,
  value,
  color,
  hint,
  flashing = false,
  delta = null,
}: {
  label: string;
  value: number;
  color: string;
  hint?: string;
  flashing?: boolean;
  delta?: number | null;
}) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-baseline text-[9px] font-black uppercase">
        <span className="text-[var(--text-muted)] inline-flex items-center gap-1.5">
          {label}
          {hint && <HintButton title={hint} />}
        </span>
        <span className="text-white flex items-baseline gap-2">
          {pct}/100
          {delta !== null && delta !== 0 && (
            <span
              className="font-black"
              style={{ color: delta > 0 ? color : "var(--accent-red)" }}
            >
              {delta > 0 ? `+${delta}` : delta}
            </span>
          )}
        </span>
      </div>
      <div className={`h-3 border-2 border-black bg-[#111] overflow-hidden ${flashing ? "animate-pulse shadow-[0_0_12px_var(--accent-gold)]" : ""}`}>
        <div
          className="h-full transition-all duration-700 ease-out"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

export default function CareContent() {
  const params = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient({ chainId: CONTRACT_ADDRESSES.chainId });
  const { toast } = useToast();

  const tokenId: bigint | null = useMemo(() => {
    if (!params?.id) return null;
    try { return BigInt(params.id); } catch { return null; }
  }, [params?.id]);

  // Cock name (for the modal title)
  const cockName = useCockName(tokenId ?? undefined);

  // Multicall: ownerOf + cockNames + getEffectiveStats + careData + careFee
  const { data: state, isLoading, refetch } = useQuery({
    queryKey: ["careHub", String(tokenId ?? ""), CONTRACT_ADDRESSES.chainId],
    queryFn: async () => {
      if (!publicClient || tokenId === null) return null;
      const calls = [
        { address: CONTRACT_ADDRESSES.NFT,  abi: NFT_READ_ABI,  functionName: "ownerOf" as const,          args: [tokenId] as const },
        { address: CONTRACT_ADDRESSES.NFT,  abi: NFT_READ_ABI,  functionName: "cockNames" as const,        args: [tokenId] as const },
        { address: CONTRACT_ADDRESSES.CARE, abi: CARE_READ_ABI, functionName: "getEffectiveStats" as const, args: [tokenId] as const },
        { address: CONTRACT_ADDRESSES.CARE, abi: CARE_READ_ABI, functionName: "careData" as const,         args: [tokenId] as const },
        { address: CONTRACT_ADDRESSES.CARE, abi: CARE_READ_ABI, functionName: "careFee" as const,          args: [] as const },
      ];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const results = await publicClient.multicall({ contracts: calls as any, allowFailure: true });
      const r = (i: number) => results[i];
      const owner = r(0) && r(0)!.status === "success" ? (r(0)!.result as string) : null;
      if (!owner) return { exists: false } as const;
      const name = r(1) && r(1)!.status === "success" ? String(r(1)!.result) : `Cock #${tokenId}`;
      const eff = r(2) && r(2)!.status === "success" ? (r(2)!.result as readonly unknown[]) : null;
      const care = r(3) && r(3)!.status === "success" ? (r(3)!.result as readonly unknown[]) : null;
      const fee = r(4) && r(4)!.status === "success" ? (r(4)!.result as bigint) : 0n;

      const mood = eff ? Number(eff[0]) : 50;
      const energy = eff ? Number(eff[1]) : 50;
      const grit = eff ? Number(eff[2]) : 50;
      const lastFeedDay  = care ? Number(care[0]) : 0;
      const lastGroomDay = care ? Number(care[1]) : 0;
      const lastTrainDay = care ? Number(care[2]) : 0;
      const streak = care ? Number(care[4]) : 0;
      const today = Math.floor(Date.now() / 86_400_000);
      return {
        exists: true as const,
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
    staleTime: STALE_TIME_MS,
  });

  // ─── Modal state (minigame flow) ─────────────────────────────────────────
  const [activeAction, setActiveAction] = useState<Action | null>(null);
  const [rps, setRps] = useState<Rps>(0);
  const [resultDelta, setResultDelta] = useState<{ stat: "mood" | "energy" | "grit"; amount: number; rpsUsed: Rps } | null>(null);

  // Snapshot of stats taken at the moment the user confirms the action,
  // so we can compute the actual boost after tx confirms.
  const preActionStatsRef = useRef<{ mood: number; energy: number; grit: number } | null>(null);
  const submittedRpsRef = useRef<Rps>(0);

  // Stat-bar inline delta + flash (lingers after modal close)
  const [lastDelta, setLastDelta] = useState<{ stat: "mood" | "energy" | "grit"; amount: number } | null>(null);
  const [flashStat, setFlashStat] = useState<"mood" | "energy" | "grit" | null>(null);

  const { writeContract, data: txHash, isPending: isSigning, error: writeError, reset: resetTx } = useWriteContract();
  const { isLoading: isWaiting, isSuccess: txSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  const [pendingAction, setPendingAction] = useState<Action | null>(null);
  const isModalPending = pendingAction !== null && (isSigning || isWaiting);

  useEffect(() => {
    if (writeError) {
      LOG("care write error", { message: writeError.message });
      toast(friendlyError(writeError.message), "error");
      setPendingAction(null);
      preActionStatsRef.current = null;
    }
  }, [writeError, toast]);

  // After tx confirms: refetch, compute delta, reveal result in modal
  useEffect(() => {
    if (!txSuccess) return;
    const a = pendingAction;
    if (a === null) return;
    const before = preActionStatsRef.current;
    const usedRps = submittedRpsRef.current;
    const meta = ACTION_META[a];
    const statKey = meta.stat;

    setPendingAction(null);
    resetTx();
    queryClient.invalidateQueries({ queryKey: ["careHub"] });
    queryClient.invalidateQueries({ queryKey: ["cockHub"] });
    preActionStatsRef.current = null;

    (async () => {
      // Wait briefly so any RPC node we hit has had time to index the latest block.
      // Some public Mantle Sepolia endpoints lag a beat behind after a tx confirms;
      // refetching too fast can return stale state (button stays clickable,
      // delta shows as 0 even when the action succeeded).
      await new Promise((r) => window.setTimeout(r, 1500));
      let res = await refetch();
      // If the lastInteraction-bound stat day flag still looks stale, retry once.
      // Fresh tx => contract set lastFeedDay/lastGroomDay/lastTrainDay = today,
      // so the matching `*Ready` flag should be FALSE.
      const stillStale = res.data && res.data.exists && (
        (a === 0 && res.data.feedReady) ||
        (a === 1 && res.data.groomReady) ||
        (a === 2 && res.data.trainReady)
      );
      if (stillStale) {
        await new Promise((r) => window.setTimeout(r, 1500));
        res = await refetch();
      }
      const after = res.data;
      if (!before || !after || !after.exists) {
        setResultDelta({ stat: statKey, amount: 0, rpsUsed: usedRps });
        return;
      }
      const beforeVal = statKey === "mood" ? before.mood : statKey === "energy" ? before.energy : before.grit;
      const afterVal  = statKey === "mood" ? after.mood  : statKey === "energy" ? after.energy  : after.grit;
      const delta = afterVal - beforeVal;
      setResultDelta({ stat: statKey, amount: delta, rpsUsed: usedRps });
      setLastDelta({ stat: statKey, amount: delta });
      setFlashStat(statKey);
      window.setTimeout(() => setFlashStat(null), 1500);
      window.setTimeout(() => setLastDelta(null), 8000);
    })().catch((e) => {
      LOG("post-care refetch failed", { error: e instanceof Error ? e.message : String(e) });
      setResultDelta({ stat: statKey, amount: 0, rpsUsed: usedRps });
    });
  }, [txSuccess, pendingAction, queryClient, refetch, resetTx]);

  const openModal = (action: Action) => {
    setActiveAction(action);
    setResultDelta(null);
  };
  const closeModal = () => {
    if (isModalPending) return; // don't allow closing mid-tx
    setActiveAction(null);
    setResultDelta(null);
  };
  const confirmCare = () => {
    if (tokenId === null || activeAction === null || !state || !state.exists) return;
    LOG("care invoke", { tokenId: String(tokenId), action: activeAction, rps });
    preActionStatsRef.current = { mood: state.mood, energy: state.energy, grit: state.grit };
    submittedRpsRef.current = rps;
    setPendingAction(activeAction);
    writeContract({
      address: CONTRACT_ADDRESSES.CARE,
      abi: CARE_WRITE_ABI,
      functionName: "care",
      args: [tokenId, activeAction, rps],
      value: state.fee,
    });
  };

  if (tokenId === null) {
    return (
      <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] sunburst-bg relative overflow-hidden">
        <div className="scanlines" />
        <Navbar />
        <main className="max-w-3xl mx-auto px-4 py-12 text-center relative z-10">
          <h1 className="header-arcade italic text-[var(--accent-red)] mb-4">BAD ID</h1>
          <Link href="/club" className="btn-retro mt-6 inline-block">BACK TO THE CLUB</Link>
        </main>
      </div>
    );
  }

  if (isLoading || !state) {
    return (
      <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] sunburst-bg relative overflow-hidden">
        <div className="scanlines" />
        <Navbar />
        <main className="max-w-3xl mx-auto px-4 py-12 text-center relative z-10">
          <p className="text-[10px] uppercase tracking-[0.5em] text-[var(--accent-gold)] animate-pulse">WAKING THE COCK...</p>
        </main>
      </div>
    );
  }

  if (!state.exists) {
    return (
      <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] sunburst-bg relative overflow-hidden">
        <div className="scanlines" />
        <Navbar />
        <main className="max-w-3xl mx-auto px-4 py-12 text-center relative z-10">
          <h1 className="header-arcade italic text-[var(--accent-red)] mb-4">COCK NOT FOUND</h1>
          <p className="text-[10px] uppercase text-[var(--text-muted)] mb-6">This cock doesn&apos;t exist or burned in battle.</p>
          <Link href="/club" className="btn-retro inline-block">BACK TO THE CLUB</Link>
        </main>
      </div>
    );
  }

  const isOwner = Boolean(address && state.owner && state.owner.toLowerCase() === address.toLowerCase());
  const readyCount = [state.feedReady, state.groomReady, state.trainReady].filter(Boolean).length;
  const activeMeta = activeAction !== null ? ACTION_META[activeAction] : null;

  return (
    <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] sunburst-bg relative overflow-hidden">
      <div className="scanlines" />
      <Navbar />

      <main className="max-w-3xl mx-auto px-4 py-6 sm:py-10 relative z-10 space-y-6">
        {/* ◀ BACK */}
        <Link
          href={`/cock/${tokenId}`}
          className="inline-flex items-center text-[8px] uppercase tracking-widest text-[var(--text-muted)] hover:text-[var(--accent-gold)] transition-colors"
        >
          ◀ BACK TO COCK
        </Link>

        {/* Identity strip */}
        <section className="panel-bevel p-3 sm:p-4">
          <div className="grid grid-cols-[auto_1fr_auto] gap-3 sm:gap-4 items-center">
            <CockImage tokenId={tokenId} compact alt={`Cock #${tokenId}`} />
            <div>
              <CockNameLabel tokenId={tokenId} className="text-[12px] font-black text-[var(--accent-gold)] italic block" />
              <p className="text-[8px] uppercase text-[var(--text-muted)]">#{String(tokenId)} &middot; CARE</p>
            </div>
            <div className="text-right inline-flex items-center gap-1.5">
              <div>
                <p className="text-[9px] font-black text-[var(--accent-gold)] uppercase">🔥 {state.streak} DAY{state.streak === 1 ? "" : "S"}</p>
                <p className="text-[7px] uppercase text-[var(--text-muted)]">STREAK</p>
              </div>
              <HintButton title="Hit all 3 actions in one day to grow your streak. Higher streak = bonus stat growth." />
            </div>
          </div>
        </section>

        {/* Vitals (the source of truth — what your cock IS right now) */}
        <section className="panel-bevel p-4 sm:p-6">
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="text-[11px] font-black uppercase italic text-white inline-flex items-center gap-1.5">
              VITALS
              <HintButton title="Stats decay -2 / day if you ghost your cock. Grit tips the coin-flip in arena tiebreakers." />
            </h2>
            <span className="text-[8px] font-black uppercase text-[var(--text-muted)]">{readyCount}/3 ACTIONS LEFT TODAY</span>
          </div>
          <div className="space-y-3">
            <StatBar
              label="MOOD"
              value={state.mood}
              color="var(--accent-blue)"
              flashing={flashStat === "mood"}
              delta={lastDelta?.stat === "mood" ? lastDelta.amount : null}
            />
            <StatBar
              label="ENERGY"
              value={state.energy}
              color="var(--accent-gold)"
              flashing={flashStat === "energy"}
              delta={lastDelta?.stat === "energy" ? lastDelta.amount : null}
            />
            <StatBar
              label="GRIT"
              value={state.grit}
              color="var(--accent-red)"
              flashing={flashStat === "grit"}
              delta={lastDelta?.stat === "grit" ? lastDelta.amount : null}
            />
          </div>
        </section>

        {/* Big game-y action icon grid — Tamagotchi-style menu */}
        <section className="panel-bevel p-4 sm:p-6">
          <div className="flex items-baseline justify-between mb-3 flex-wrap gap-2">
            <h2 className="text-[11px] font-black uppercase italic text-white inline-flex items-center gap-1.5">
              DAILY ACTIONS
              <HintButton title="One feed + one groom + one train per day, max. Cooldowns reset at midnight UTC." />
            </h2>
            <span className="text-[7px] uppercase text-[var(--text-muted)] italic">tap to play</span>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {(["0", "1", "2"] as const).map((a) => {
              const action = Number(a) as Action;
              const meta = ACTION_META[action];
              const ready = action === 0 ? state.feedReady : action === 1 ? state.groomReady : state.trainReady;
              const disabled = !ready || !isOwner || isModalPending;
              return (
                <button
                  key={action}
                  type="button"
                  onClick={() => !disabled && openModal(action)}
                  disabled={disabled}
                  className="group relative flex flex-col items-center justify-center gap-1 p-3 sm:p-4 min-h-[110px] border-2 border-black bg-[var(--bg-panel)] hover:-translate-y-0.5 active:translate-y-0 transition-transform disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0 shadow-[3px_3px_0_0_#000]"
                  style={{ borderLeftColor: ready ? meta.color : undefined, borderLeftWidth: ready ? "6px" : undefined }}
                  aria-label={ready ? `${meta.label} this cock` : `${meta.label}: done today`}
                >
                  <span className="text-3xl sm:text-4xl leading-none" aria-hidden>{meta.emoji}</span>
                  <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider" style={{ color: ready ? meta.color : "var(--text-muted)" }}>
                    {meta.label}
                  </span>
                  <span className="text-[7px] uppercase text-[var(--text-muted)] font-black">+{meta.stat}</span>
                  {!ready && (
                    <span className="absolute top-1 right-1 text-[6px] uppercase font-black tracking-widest text-[var(--text-muted)] bg-black/60 px-1 py-0.5">
                      DONE
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {!isOwner && (
            <p className="text-[8px] uppercase text-[var(--text-muted)] italic text-center mt-3">
              {isConnected ? "Only the owner can care for this cock." : "Connect wallet to care."}
            </p>
          )}
        </section>
      </main>

      {/* ═══ MINIGAME MODAL ═══ */}
      {activeAction !== null && activeMeta && (
        <div
          className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm"
          onClick={closeModal}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="panel-bevel p-5 sm:p-6 w-full max-w-md space-y-4 relative"
            onClick={(e) => e.stopPropagation()}
            style={{ borderLeft: `6px solid ${activeMeta.color}` }}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[8px] uppercase tracking-[0.3em] text-[var(--text-muted)]">{activeMeta.label} MINIGAME</p>
                <h3 className="text-[14px] sm:text-[16px] font-black uppercase italic text-white">
                  <span className="mr-2">{activeMeta.emoji}</span>
                  {activeMeta.verb} {cockName ? cockName : `Cock #${String(tokenId)}`}?
                </h3>
                <p className="text-[8px] uppercase font-black mt-0.5" style={{ color: activeMeta.color }}>
                  +{activeMeta.stat.toUpperCase()}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                disabled={isModalPending}
                className="text-[var(--text-muted)] hover:text-white text-lg font-black w-8 h-8 flex items-center justify-center disabled:opacity-30"
                aria-label="Close"
              >
                ×
              </button>
            </div>

            {/* RPS picker — big and central */}
            {resultDelta === null ? (
              <>
                <div className="panel-inset p-4 space-y-3">
                  <p className="text-[9px] uppercase text-[var(--text-secondary)] text-center inline-flex items-center justify-center gap-1.5 w-full">
                    Pick your move
                    <HintButton title="Different RPS picks give different stat bonuses. Try them all to find what your cock likes." />
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {([0, 1, 2] as const).map((c) => {
                      const r = c as Rps;
                      const m = RPS_META[r];
                      const selected = rps === r;
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setRps(r)}
                          disabled={isModalPending}
                          className={`min-h-[80px] flex flex-col items-center justify-center gap-1 border-2 border-black transition-colors disabled:opacity-40 ${
                            selected
                              ? "bg-[var(--accent-gold)] text-black shadow-[3px_3px_0_0_#000]"
                              : "bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:bg-[#222]"
                          }`}
                          aria-pressed={selected}
                          aria-label={m.label}
                        >
                          <span className="text-3xl leading-none" aria-hidden>{m.glyph}</span>
                          <span className="text-[8px] font-black uppercase tracking-widest">{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={isModalPending}
                    className="btn-retro flex-1 min-h-[44px] text-[10px] disabled:opacity-40"
                    style={{ backgroundColor: "var(--bg-light)" }}
                  >
                    CANCEL
                  </button>
                  <button
                    type="button"
                    onClick={confirmCare}
                    disabled={isModalPending}
                    className="btn-retro flex-1 min-h-[44px] text-[10px] tracking-wider disabled:opacity-40"
                    style={{ backgroundColor: activeMeta.color }}
                  >
                    {isSigning ? "SIGN IN WALLET" : isWaiting ? `${activeMeta.verb.toUpperCase()}…` : "DO IT"}
                  </button>
                </div>
              </>
            ) : (
              // Result reveal
              <div className="panel-inset p-5 space-y-3 text-center animate-in fade-in zoom-in duration-300">
                <p className="text-[8px] uppercase tracking-[0.3em] text-[var(--text-muted)]">YOU PICKED</p>
                <p className="text-4xl leading-none">{RPS_META[resultDelta.rpsUsed].glyph}</p>
                <p className="text-[10px] font-black uppercase text-white">{RPS_META[resultDelta.rpsUsed].label}</p>
                <div className="border-t-2 border-black pt-3">
                  <p className="text-[9px] uppercase text-[var(--text-muted)] mb-1">STAT GAIN</p>
                  <p className="text-2xl sm:text-3xl font-black" style={{ color: activeMeta.color }}>
                    {resultDelta.stat.toUpperCase()} {resultDelta.amount >= 0 ? "+" : ""}{resultDelta.amount}
                  </p>
                  {resultDelta.amount >= 5 && (
                    <p className="text-[10px] font-black text-[var(--accent-gold)] mt-1 animate-pulse">🎲 LUCKY!</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  className="btn-retro w-full min-h-[44px] text-[10px] tracking-wider"
                >
                  NICE
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
