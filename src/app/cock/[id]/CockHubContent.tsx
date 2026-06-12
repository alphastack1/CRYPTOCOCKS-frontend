"use client";

import { useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAccount, usePublicClient, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatEther } from "viem";
import { Navbar } from "@/components/Navbar";
import { CONTRACT_ADDRESSES, ALIGNMENT_LABELS, ALIGNMENT_COLORS } from "@/config/contracts";
import { STALE_TIME_MS, REFETCH_INTERVAL_MS } from "@/config/app-config";
import { NFT_READ_ABI, CARE_READ_ABI, CocksArenaABI } from "@/abis";
import { CockImage } from "@/components/CockImage";
import { CockNameLabel } from "@/components/CockNameLabel";
import { AlignmentBadge } from "@/components/AlignmentBadge";
import { CockChatPanel } from "@/components/CockChatPanel";
import { ExplorerLink } from "@/components/ExplorerLink";
import { useAlignment } from "@/hooks/useAlignment";
import { useBattleHistory } from "@/hooks/useBattleHistory";
import { useToast } from "@/components/ToastProvider";

const LOG = (msg: string, data?: Record<string, unknown>) => {
  if (typeof window === "undefined") return;
  console.log(`[CRYPTOCOCKS] CockHub ${msg}`, data ?? "");
};

/** Two-line trait row: label on top in small caps muted, value below in body. */
function TraitRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="leading-tight">
      <div className="text-[7px] font-black uppercase tracking-widest text-[var(--text-muted)]">{label}</div>
      <div className="text-[10px] text-[var(--text-primary)]">{value}</div>
    </div>
  );
}

function statWord(value: number, kind: "mood" | "energy" | "grit"): string {
  if (kind === "mood") {
    if (value >= 70) return "HIGH";
    if (value <= 30) return "LOW";
    return "EVEN";
  }
  if (kind === "energy") {
    if (value >= 70) return "WIRED";
    if (value <= 30) return "DRAINED";
    return "STEADY";
  }
  if (value >= 70) return "IRON";
  if (value <= 30) return "SHAKY";
  return "CENTERED";
}

function StatBar({ label, value, color, kind }: { label: string; value: number; color: string; kind: "mood" | "energy" | "grit" }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-baseline text-[9px] font-black uppercase">
        <span className="text-[var(--text-muted)]">{label}</span>
        <span className="text-white">
          {pct}/100 <span className="text-[var(--text-muted)] ml-1">({statWord(value, kind)})</span>
        </span>
      </div>
      <div className="h-3 border-2 border-black bg-[#111] overflow-hidden">
        <div className="h-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

export default function CockHubContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient({ chainId: CONTRACT_ADDRESSES.chainId });
  const { toast } = useToast();

  // Validate the id segment up-front so a bogus URL doesn't crash the page.
  const tokenId: bigint | null = useMemo(() => {
    if (!params?.id) return null;
    try { return BigInt(params.id); } catch { return null; }
  }, [params?.id]);

  const { alignment } = useAlignment(tokenId ?? undefined);
  const { history, wins, losses } = useBattleHistory(tokenId ?? undefined);

  // Single multicall batch: ownerOf + cocks + cockNames + agentWallet + getEffectiveStats + careData
  const { data: hub, isLoading } = useQuery({
    queryKey: ["cockHub", String(tokenId ?? ""), CONTRACT_ADDRESSES.chainId],
    queryFn: async () => {
      if (!publicClient || tokenId === null) return null;
      const calls = [
        { address: CONTRACT_ADDRESSES.NFT, abi: NFT_READ_ABI, functionName: "ownerOf" as const, args: [tokenId] as const },
        { address: CONTRACT_ADDRESSES.NFT, abi: NFT_READ_ABI, functionName: "cocks" as const, args: [tokenId] as const },
        { address: CONTRACT_ADDRESSES.NFT, abi: NFT_READ_ABI, functionName: "cockNames" as const, args: [tokenId] as const },
        { address: CONTRACT_ADDRESSES.NFT, abi: NFT_READ_ABI, functionName: "getAgentWallet" as const, args: [tokenId] as const },
        { address: CONTRACT_ADDRESSES.NFT, abi: NFT_READ_ABI, functionName: "tokenURI" as const, args: [tokenId] as const },
        { address: CONTRACT_ADDRESSES.CARE, abi: CARE_READ_ABI, functionName: "getEffectiveStats" as const, args: [tokenId] as const },
        { address: CONTRACT_ADDRESSES.CARE, abi: CARE_READ_ABI, functionName: "careData" as const, args: [tokenId] as const },
      ];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const results = await publicClient.multicall({ contracts: calls as any, allowFailure: true });
      const r = (i: number) => results[i];
      const owner = r(0) && r(0)!.status === "success" ? (r(0)!.result as string) : null;
      if (!owner) return { exists: false } as const;

      const cockTuple = r(1) && r(1)!.status === "success" ? (r(1)!.result as readonly unknown[]) : null;
      const name = r(2) && r(2)!.status === "success" ? String(r(2)!.result) : `Cock #${tokenId}`;
      const agentWallet = r(3) && r(3)!.status === "success" ? (r(3)!.result as string) : null;
      const tokenURI = r(4) && r(4)!.status === "success" ? String(r(4)!.result) : null;
      const eff = r(5) && r(5)!.status === "success" ? (r(5)!.result as readonly unknown[]) : null;
      const care = r(6) && r(6)!.status === "success" ? (r(6)!.result as readonly unknown[]) : null;

      // cocks(): [lockedEth, seed, level, inBattle, mood, energy, grit]
      const lockedEth = cockTuple ? (cockTuple[0] as bigint) : 0n;
      const level = cockTuple ? Number(cockTuple[2]) : 1;
      const inBattle = cockTuple ? Boolean(cockTuple[3]) : false;
      const rawMood = cockTuple ? Number(cockTuple[4]) : 50;
      const rawEnergy = cockTuple ? Number(cockTuple[5]) : 50;
      const rawGrit = cockTuple ? Number(cockTuple[6]) : 50;

      // Effective stats (post-decay) - prefer these for display
      const mood = eff ? Number(eff[0]) : rawMood;
      const energy = eff ? Number(eff[1]) : rawEnergy;
      const grit = eff ? Number(eff[2]) : rawGrit;

      // careData(): [lastFeedDay, lastGroomDay, lastTrainDay, lastInteraction, streak, lastStreakDay, rpsCounter]
      const streak = care ? Number(care[4]) : 0;
      const lastFeedDay = care ? Number(care[0]) : 0;
      const lastGroomDay = care ? Number(care[1]) : 0;
      const lastTrainDay = care ? Number(care[2]) : 0;
      const today = Math.floor(Date.now() / 86_400_000);
      const feedReady = today > lastFeedDay;
      const groomReady = today > lastGroomDay;
      const trainReady = today > lastTrainDay;

      // Decode tokenURI for image + visual-trait attributes
      let imageDataUrl: string | null = null;
      let bodyColor: string | null = null;
      let headgear: string | null = null;
      let background: string | null = null;
      let pattern: string | null = null;
      if (tokenURI?.startsWith("data:application/json;base64,")) {
        try {
          const b64 = tokenURI.split(",")[1];
          if (b64) {
            const json = JSON.parse(atob(b64)) as {
              image?: string;
              attributes?: Array<{ trait_type?: string; value?: string | number }>;
            };
            imageDataUrl = json.image ?? null;
            for (const a of json.attributes ?? []) {
              const v = typeof a.value === "string" ? a.value : String(a.value ?? "");
              if (a.trait_type === "Body Color") bodyColor = v;
              else if (a.trait_type === "Headgear") headgear = v;
              else if (a.trait_type === "Background") background = v;
              else if (a.trait_type === "Pattern") pattern = v;
            }
          }
        } catch { /* swallow */ }
      }

      return {
        exists: true as const,
        owner,
        name,
        agentWallet,
        lockedEth,
        level,
        inBattle,
        mood,
        energy,
        grit,
        streak,
        feedReady,
        groomReady,
        trainReady,
        imageDataUrl,
        bodyColor,
        headgear,
        background,
        pattern,
      };
    },
    enabled: Boolean(publicClient && tokenId !== null),
    staleTime: STALE_TIME_MS,
    refetchInterval: REFETCH_INTERVAL_MS,
  });

  // Send-to-arena (only enabled if owner viewing + not already in battle).
  const { writeContract, data: txHash, isPending: isCreating, error: createError } = useWriteContract();
  const { isSuccess: createSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  const isOwner = Boolean(address && hub && hub.exists && hub.owner && hub.owner.toLowerCase() === address.toLowerCase());

  const sendToArena = () => {
    if (tokenId === null || !isOwner) return;
    LOG("send to arena", { tokenId: String(tokenId) });
    writeContract({
      address: CONTRACT_ADDRESSES.ARENA,
      abi: CocksArenaABI as unknown as readonly unknown[],
      functionName: "createChallenge",
      args: [tokenId],
    });
  };

  // Toast feedback
  if (createError && typeof window !== "undefined") {
    LOG("send to arena error", { message: createError.message });
  }
  if (createSuccess) {
    toast("Cock sent to the arena.", "success");
    queryClient.invalidateQueries({ queryKey: ["arenaChallenges"] });
    queryClient.invalidateQueries({ queryKey: ["cockHub", String(tokenId)] });
    router.push("/arena");
  }

  if (tokenId === null) {
    return (
      <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] sunburst-bg relative overflow-hidden">
        <div className="scanlines" />
        <Navbar />
        <main className="max-w-3xl mx-auto px-4 py-12 text-center relative z-10">
          <h1 className="header-arcade italic text-[var(--accent-red)] mb-4">BAD ID</h1>
          <p className="text-[10px] uppercase text-[var(--text-muted)]">That cock id is malformed.</p>
          <Link href="/club" className="btn-retro mt-6 inline-block">BACK TO THE CLUB</Link>
        </main>
      </div>
    );
  }

  if (isLoading || !hub) {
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

  if (!hub.exists) {
    return (
      <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] sunburst-bg relative overflow-hidden">
        <div className="scanlines" />
        <Navbar />
        <main className="max-w-3xl mx-auto px-4 py-12 text-center relative z-10">
          <h1 className="header-arcade italic text-[var(--accent-red)] mb-4">COCK NOT FOUND</h1>
          <p className="text-[10px] uppercase text-[var(--text-muted)] mb-2">This token doesn&apos;t exist or burned in battle.</p>
          <p className="text-[8px] uppercase text-[var(--text-muted)] mb-6">Once a cock burns, it&apos;s gone forever.</p>
          <Link href="/club" className="btn-retro inline-block">BACK TO THE CLUB</Link>
        </main>
      </div>
    );
  }

  const alignNum = alignment;
  const alignName = alignNum !== null && alignNum >= 0 && alignNum <= 8 ? ALIGNMENT_LABELS[alignNum] : "Unknown";
  const palette = alignNum !== null && alignNum >= 0 && alignNum <= 8 ? ALIGNMENT_COLORS[alignNum] : null;
  const isTxPending = Boolean(txHash && !createSuccess && !createError);

  return (
    <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] sunburst-bg relative overflow-hidden">
      <div className="scanlines" />
      <Navbar />

      <main className="max-w-3xl mx-auto px-4 py-6 sm:py-10 relative z-10 space-y-6">
        {/* ◀ BACK */}
        <Link
          href="/club"
          className="inline-flex items-center text-[8px] uppercase tracking-widest text-[var(--text-muted)] hover:text-[var(--accent-gold)] transition-colors"
        >
          ◀ BACK TO THE CLUB
        </Link>

        {/* ═══ SECTION A · HERO ═══ */}
        <section className="panel-bevel p-4 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-4 sm:gap-6 items-start">
            <div className="flex justify-center">
              <CockImage tokenId={tokenId} alt={`Cock #${tokenId}`} className="w-44 h-44 sm:w-56 sm:h-56" />
            </div>
            <div className="space-y-2">
              <CockNameLabel tokenId={tokenId} className="text-base sm:text-lg font-black text-[var(--accent-gold)] italic" />
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="chip-status bg-[var(--accent-red)] text-white">LVL {hub.level}</span>
                <AlignmentBadge packed={alignNum} size="xs" noLabel />
                {hub.inBattle ? (
                  <span className="chip-status bg-[var(--accent-red)] text-white animate-pulse">IN BATTLE</span>
                ) : (
                  <span className="chip-status bg-[var(--accent-gold)] text-black">READY</span>
                )}
              </div>
              <div className="text-[9px] font-black uppercase text-[var(--text-secondary)]">
                LIFE BOND: <span className="text-[var(--accent-gold)]">{parseFloat(formatEther(hub.lockedEth)).toFixed(4)} MNT</span>
              </div>
              <div className="text-[7px] uppercase text-[var(--text-muted)]">
                Owner: <span className="font-mono">{hub.owner.slice(0, 6)}…{hub.owner.slice(-4)}</span>
              </div>
              <ExplorerLink
                kind="token"
                value={String(tokenId)}
                tokenContract={CONTRACT_ADDRESSES.NFT}
                label="VIEW ON EXPLORER"
              />

              {/* ── Visual traits ── */}
              {(hub.bodyColor || hub.headgear || hub.background || hub.pattern) && (
                <div className="mt-3 pt-3 border-t-2 border-black">
                  <div className="text-[8px] font-black uppercase tracking-widest text-[var(--text-muted)] mb-2">
                    Traits
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                    {hub.headgear && <TraitRow label="Headgear" value={hub.headgear} />}
                    {hub.bodyColor && <TraitRow label="Body" value={hub.bodyColor} />}
                    {hub.background && <TraitRow label="Background" value={hub.background} />}
                    {hub.pattern && <TraitRow label="Pattern" value={hub.pattern} />}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ═══ SECTION B · VITALS ═══ */}
        <section className="panel-bevel p-4 sm:p-6">
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="text-[11px] font-black uppercase italic text-white">VITALS</h2>
            <span className="text-[8px] text-[var(--text-muted)] uppercase tracking-widest">decays −2/day</span>
          </div>
          <div className="space-y-3">
            <StatBar label="MOOD" value={hub.mood} color="var(--accent-blue)" kind="mood" />
            <StatBar label="ENERGY" value={hub.energy} color="var(--accent-gold)" kind="energy" />
            <StatBar label="GRIT" value={hub.grit} color="var(--accent-red)" kind="grit" />
          </div>
          <div className="mt-4 flex items-center justify-between border-t-2 border-black pt-3">
            <span className="text-[9px] font-black uppercase text-[var(--text-muted)]">STREAK</span>
            <span className="text-[10px] font-black text-[var(--accent-gold)]">
              🔥 {hub.streak} DAY{hub.streak === 1 ? "" : "S"}
            </span>
          </div>
          <p className="text-[7px] uppercase text-[var(--text-muted)] italic mt-2">
            Grit tips the coin-flip when arena moves cancel out. Train daily.
          </p>
        </section>

        {/* ═══ SECTION C · CARE (button to /cock/[id]/care) ═══ */}
        <section className="panel-bevel p-4 sm:p-6">
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="text-[11px] font-black uppercase italic text-white">CARE</h2>
            <span className="text-[8px] font-black uppercase text-[var(--text-muted)]">
              {[hub.feedReady, hub.groomReady, hub.trainReady].filter(Boolean).length}/3 ACTIONS READY TODAY
            </span>
          </div>
          <p className="text-[9px] uppercase text-[var(--text-secondary)] mb-4 leading-relaxed">
            Feed, groom, and train your cock daily. Hit all three in a single day for streak. RPS minigame for bonus stat boost.
          </p>
          {isOwner ? (
            <Link
              href={`/cock/${tokenId}/care`}
              className="btn-retro btn-retro-gold w-full min-h-[44px] flex items-center justify-center text-[10px] tracking-wider"
            >
              {(hub.feedReady || hub.groomReady || hub.trainReady) ? "OPEN CARE - ACTIONS WAITING" : "OPEN CARE PAGE"}
            </Link>
          ) : (
            <p className="text-[8px] uppercase text-[var(--text-muted)] italic text-center py-2">
              Only the owner can care for this cock.
            </p>
          )}
        </section>

        {/* ═══ SECTION D · TALK (inline chat panel) ═══ */}
        <CockChatPanel tokenId={tokenId} />

        {/* ═══ SECTION E · HISTORY ═══
            All visible cocks are alive, which means every recorded battle was a
            win (losers burn). So we drop the W/L breakdown and just list the
            battles fought. */}
        <section className="panel-bevel p-4 sm:p-6">
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="text-[11px] font-black uppercase italic text-white">HISTORY</h2>
            <span className="text-[9px] font-black uppercase text-[var(--accent-gold)]">
              {history.length} BATTLE{history.length === 1 ? "" : "S"} WON
            </span>
          </div>
          {history.length === 0 ? (
            <p className="text-[9px] uppercase text-[var(--text-muted)] italic text-center py-3">
              No battles yet. Send this cock to the arena to make some.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {history.slice(0, 6).map((m, i) => (
                <li
                  key={`${String(m.challengeId)}-${i}`}
                  className="panel-inset p-2 flex items-center justify-between text-[9px]"
                >
                  <span className="text-[var(--text-muted)] uppercase">Battle #{String(m.challengeId)}</span>
                  <span className="text-[var(--text-secondary)] uppercase truncate mx-2">{m.moveSummary}</span>
                  <span className="font-black uppercase text-[var(--accent-gold)]">WON</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ═══ SECTION F · ENTER THE ARENA ═══ */}
        <section className={`panel-bevel p-4 sm:p-6 ${hub.inBattle ? "opacity-70" : "border-4 border-[var(--accent-red)] battle-glow-live"}`}>
          <h2 className="text-[11px] font-black uppercase italic text-white mb-2">ENTER THE ARENA</h2>
          <p className="text-[9px] uppercase text-[var(--text-secondary)] mb-1 leading-relaxed">
            Risk it. Win - take the loser&apos;s locked MNT.
          </p>
          <p className="text-[9px] uppercase text-[var(--accent-red)] mb-4 leading-relaxed font-black">
            Lose - your cock burns on chain. Forever.
          </p>
          {hub.inBattle ? (
            <Link
              href="/arena"
              className="btn-retro w-full min-h-[44px] flex items-center justify-center text-[10px] tracking-wider"
              style={{ backgroundColor: "var(--accent-red)" }}
            >
              IN BATTLE - VIEW THE ARENA
            </Link>
          ) : isOwner ? (
            <button
              type="button"
              onClick={sendToArena}
              disabled={!isConnected || isCreating || isTxPending}
              className="btn-retro w-full min-h-[44px] text-[10px] tracking-wider disabled:opacity-50"
              style={{ backgroundColor: "var(--accent-red)" }}
            >
              {isTxPending ? "CONFIRMING…" : isCreating ? "SENDING…" : "SEND TO ARENA"}
            </button>
          ) : (
            <p className="text-[8px] uppercase text-[var(--text-muted)] italic text-center py-2">
              Only the owner can send this cock to fight.
            </p>
          )}
        </section>

        {/* ═══ SECTION G · AGENT IDENTITY (ERC-8004 footer) ═══ */}
        <section className="panel-inset p-4 sm:p-5 border-l-4 border-[var(--accent-blue)]/60 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p className="text-[9px] font-black uppercase tracking-[0.25em] text-[var(--accent-blue)]">
              ⚙ AGENT INFO
            </p>
            <p className="text-[7px] font-black uppercase tracking-widest text-[var(--text-muted)]">
              ERC-8004
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[9px] uppercase">
            <div className="flex items-center gap-2">
              <span className="text-[var(--text-muted)] font-black">ALIGNMENT</span>
              <span className="text-white">{alignName}</span>
              {alignNum !== null && palette ? (
                <span className="inline-block w-3 h-3 border border-black" style={{ backgroundColor: palette.bg }} />
              ) : null}
            </div>
            {hub.agentWallet && hub.agentWallet !== "0x0000000000000000000000000000000000000000" && (
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[var(--text-muted)] font-black shrink-0">WALLET</span>
                <span className="text-white font-mono truncate">{hub.agentWallet.slice(0, 8)}…{hub.agentWallet.slice(-6)}</span>
              </div>
            )}
          </div>
          <p className="text-[8px] uppercase text-[var(--text-muted)] italic">
            This NFT is also a spec-compliant ERC-8004 agent on Mantle.
          </p>
        </section>
      </main>
    </div>
  );
}
