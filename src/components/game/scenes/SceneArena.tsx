"use client";

/**
 * Arena scene - the fighting hub. Organized by what the player should
 * DO right now:
 *
 *   1. Hero CTA: "Send a fighter to the Arena" - points to the Vault
 *      where createChallenge actually lives (per-cock action).
 *   2. Your active battles: any challenge the connected wallet is a
 *      fighter in. These need attention (commit, reveal, claim) and
 *      live at the top so they're impossible to miss.
 *   3. Open challenges: challenges others created waiting for an
 *      opponent. The player can tap one to drill into the battle
 *      detail where the accept-with-my-cock flow lives.
 *   4. Live now: HypePhase + Resolving battles you can WATCH.
 *   5. Recent results: read-only history, secondary.
 *
 * Reuses the existing useChallenges() hook so the legacy /arena route
 * and this scene read the same state.
 */
import { useMemo, useState } from "react";
import { useAccount, usePublicClient } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { formatEther } from "viem";
import { BackdropArena } from "../backdrops/BackdropArena";
import { CockSprite } from "../CockSprite";
import { useChallenges, ChallengeState, type ChallengeData } from "@/hooks/useChallenges";
import { useGameState } from "@/hooks/useGameState";
import { CONTRACT_ADDRESSES } from "@/config/contracts";
import { MAX_TOKEN_ID } from "@/config/app-config";
import { NFT_READ_ABI } from "@/abis";
import { cockBgColor } from "@/sprites/render";

/** localStorage key that useMyTokenIds writes to. We read it to scan a
 *  tighter range for the leaderboard than 0..MAX_TOKEN_ID. */
const KNOWN_MAX_LS_KEY = "cryptococks:knownMaxTokenId";
function readKnownMax(): number {
  if (typeof window === "undefined") return 0;
  const raw = window.localStorage.getItem(KNOWN_MAX_LS_KEY);
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) && n >= 0 ? n : 0;
}
const RANKS_CHUNK = 200;
type RankRow = { tokenId: bigint; seed: string; lockedEth: bigint; level: number; name: string };

/** Minimal per-fighter metadata for the visual battle rows. */
interface FighterMeta {
  seed: string;
  name: string;
  level: number;
  lockedEth: bigint;
}
type FighterLookup = Map<string, FighterMeta>;

/** Batched fetch of cock seed + name + level for a list of token IDs. One
 *  multicall, cached by the set of IDs. */
function useFighterMeta(tokenIds: bigint[]): FighterLookup {
  const publicClient = usePublicClient({ chainId: CONTRACT_ADDRESSES.chainId });
  const key = tokenIds.map(String).sort().join(",");
  const { data } = useQuery({
    queryKey: ["arenaFighterMeta", publicClient?.chain?.id ?? 0, key],
    queryFn: async (): Promise<FighterLookup> => {
      const m: FighterLookup = new Map();
      if (!publicClient || tokenIds.length === 0) return m;
      const calls: Array<{ address: `0x${string}`; abi: typeof NFT_READ_ABI; functionName: "cocks" | "cockNames"; args: readonly [bigint] }> = [];
      for (const id of tokenIds) {
        calls.push({ address: CONTRACT_ADDRESSES.NFT, abi: NFT_READ_ABI, functionName: "cocks", args: [id] });
        calls.push({ address: CONTRACT_ADDRESSES.NFT, abi: NFT_READ_ABI, functionName: "cockNames", args: [id] });
      }
      const res = await publicClient.multicall({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        contracts: calls as any,
        allowFailure: true,
      });
      for (let i = 0; i < tokenIds.length; i++) {
        const r0 = res[i * 2];
        const r1 = res[i * 2 + 1];
        if (!r0 || r0.status !== "success") continue;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const c = r0.result as any;
        const name = r1 && r1.status === "success" ? String(r1.result) : "";
        m.set(tokenIds[i].toString(), {
          seed: (c.seed ?? c[1]) as string,
          name: name || `#${tokenIds[i]}`,
          level: Number(c.level ?? c[2]),
          lockedEth: (c.lockedEth ?? c[0]) as bigint,
        });
      }
      return m;
    },
    enabled: Boolean(publicClient && tokenIds.length > 0),
    staleTime: 60_000,
  });
  return data ?? new Map();
}

const STATE_LABEL: Record<number, string> = {
  [ChallengeState.Pending]:   "OPEN",
  [ChallengeState.Accepted]:  "WAITING",
  [ChallengeState.HypePhase]: "HYPE",
  [ChallengeState.Resolving]: "REVEALING",
  [ChallengeState.Completed]: "DONE",
  [ChallengeState.Cancelled]: "CANCELLED",
};
const STATE_COLOR: Record<number, string> = {
  [ChallengeState.Pending]:   "var(--accent-gold)",
  [ChallengeState.Accepted]:  "var(--accent-gold)",
  [ChallengeState.HypePhase]: "var(--accent-red)",
  [ChallengeState.Resolving]: "var(--accent-red)",
  [ChallengeState.Completed]: "var(--text-muted)",
  [ChallengeState.Cancelled]: "var(--text-muted)",
};

export function SceneArena() {
  const { go } = useGameState();
  const { address, isConnected } = useAccount();
  const {
    pending, accepted, hypePhase, resolving, completed, challenges, isLoading,
  } = useChallenges();

  // Arena hosts two views: "battles" (the live + mine + history list) and
  // "ranks" (the pecking-order leaderboard). The leaderboard used to live
  // behind the gear icon, but it's a real player destination — sits more
  // naturally here.
  const [tab, setTab] = useState<"battles" | "ranks">("battles");

  const isMine = (c: ChallengeData) =>
    Boolean(address && (
      c.fighter1.toLowerCase() === address.toLowerCase() ||
      c.fighter2.toLowerCase() === address.toLowerCase()
    ));

  // YOUR action-needed pile: any open/accepted/hype/resolving battle the
  // user is a fighter in. These bubble to the very top.
  const mine = [...pending, ...accepted, ...hypePhase, ...resolving]
    .filter(isMine)
    .sort((a, b) => b.challengeId - a.challengeId);

  // Open challenges someone ELSE created (you can accept with one of your cocks)
  const openOthers = pending
    .filter((c) => !isMine(c))
    .sort((a, b) => b.challengeId - a.challengeId);

  // Live battles you can watch (the broader public list)
  const liveOthers = [...hypePhase, ...resolving]
    .filter((c) => !isMine(c))
    .sort((a, b) => b.challengeId - a.challengeId);

  // History (last 12 completed, mine first)
  const history = [...completed]
    .sort((a, b) => {
      const am = isMine(a) ? 1 : 0;
      const bm = isMine(b) ? 1 : 0;
      if (bm !== am) return bm - am;
      return b.challengeId - a.challengeId;
    })
    .slice(0, 12);

  // Collect the cock IDs that should render with sprites: anything in MINE
  // (always — they need attention) and OPEN (so they read as a personal
  // call-to-arms). Live + history rows stay compact text to keep the list
  // scan-able. We fetch in one multicall, cached for 60s.
  const visualIds = useMemo(() => {
    const ids = new Set<string>();
    const push = (b: bigint) => { if (b > 0n) ids.add(b.toString()); };
    for (const c of mine) { push(c.cock1Id); push(c.cock2Id); }
    for (const c of openOthers) { push(c.cock1Id); push(c.cock2Id); }
    return Array.from(ids).map((s) => BigInt(s));
  }, [mine, openOthers]);
  const meta = useFighterMeta(visualIds);

  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0"><BackdropArena /></div>

      {/* Title strip - shifted below the floating CockCard on desktop. The
          mobile column already keeps the CockCard above the scene so the
          stacked layout doesn't need the extra offset. */}
      <div className="absolute top-3 md:top-[80px] left-0 right-0 z-10 text-center pointer-events-none">
        <p className="gs-scene-title text-[16px] sm:text-[20px] tracking-[0.3em]">
          The Arena
        </p>
        <p className="text-[7px] uppercase tracking-[0.3em] text-[var(--text-muted)] mt-1">
          {tab === "battles"
            ? (isLoading ? "loading challenges…" : `${challenges.length} active`)
            : "by level + stake"}
        </p>
      </div>

      {/* Tab switcher — Battles / Pecking Order. Sits below the title strip,
          pinned so it doesn't scroll away with the list. */}
      <div className="absolute top-[46px] md:top-[124px] left-1/2 -translate-x-1/2 z-10 flex gap-1 border-2 border-black bg-[#0a0a0a] p-1 shadow-[3px_3px_0_0_#000]">
        <button
          type="button"
          onClick={() => setTab("battles")}
          className={`px-4 py-1.5 text-[9px] font-black uppercase tracking-widest border-2 border-black transition-all ${
            tab === "battles"
              ? "bg-[var(--accent-red)] text-white shadow-[inset_0_2px_0_0_rgba(255,255,255,0.25)]"
              : "bg-[#1a1a1a] text-[var(--text-muted)] hover:text-[var(--accent-red)]"
          }`}
        >
          Battles
        </button>
        <button
          type="button"
          onClick={() => setTab("ranks")}
          className={`px-4 py-1.5 text-[9px] font-black uppercase tracking-widest border-2 border-black transition-all ${
            tab === "ranks"
              ? "bg-[var(--accent-gold)] text-black shadow-[inset_0_2px_0_0_rgba(255,255,255,0.3)]"
              : "bg-[#1a1a1a] text-[var(--text-muted)] hover:text-[var(--accent-gold)]"
          }`}
        >
          Pecking Order
        </button>
      </div>

      {/* Scrolling list. Top inset is bigger here than other scenes so the
          tab switcher (which sits below the title) has clearance. */}
      <div className="absolute left-0 right-0 gs-arena-scroll-top gs-scene-dock z-10 overflow-y-auto px-3">
        <div className="space-y-3 pb-3 max-w-2xl mx-auto">
          {tab === "ranks" ? (
            <PeckingOrder onPick={(id) => go("cock", { id: id.toString() })} />
          ) : (
          <>
          {/* HERO: where to actually create a challenge */}
          <HeroCTA
            isConnected={isConnected}
            hasMine={mine.length > 0}
            onTapSend={() => go("vault")}
          />

          {/* 1. Your battles - action needed (VISUAL fight cards) */}
          {mine.length > 0 && (
            <Section title="Your battles" subtitle="action needed">
              {mine.map((c) => (
                <BattleCard key={c.challengeId} c={c} mine meta={meta} onTap={() => go("battle", { id: String(c.challengeId) })} />
              ))}
            </Section>
          )}

          {/* 2. Open challenges to join (VISUAL fight cards) */}
          {openOthers.length > 0 && (
            <Section title="Open challenges" subtitle="join with one of your fighters">
              {openOthers.map((c) => (
                <BattleCard key={c.challengeId} c={c} mine={false} meta={meta} onTap={() => go("battle", { id: String(c.challengeId) })} />
              ))}
            </Section>
          )}

          {/* 3. Live battles to watch / bet on (compact text rows) */}
          {liveOthers.length > 0 && (
            <Section title="Live now" subtitle="watch + bet">
              {liveOthers.map((c) => (
                <BattleRow key={c.challengeId} c={c} mine={false} onTap={() => go("battle", { id: String(c.challengeId) })} />
              ))}
            </Section>
          )}

          {/* 4. History (compact text rows) */}
          {history.length > 0 && (
            <Section title="Recent results" subtitle="last few battles">
              {history.map((c) => (
                <BattleRow key={c.challengeId} c={c} mine={isMine(c)} onTap={() => go("battle", { id: String(c.challengeId) })} />
              ))}
            </Section>
          )}

          {/* Empty case */}
          {!isLoading && challenges.length === 0 && (
            <div className="text-center py-8 space-y-2">
              <p className="text-[10px] uppercase tracking-[0.3em] text-[var(--text-muted)] font-black">
                No challenges yet
              </p>
              <p className="text-[8px] uppercase tracking-widest text-[var(--text-muted)]">
                Be the first to throw down.
              </p>
            </div>
          )}
          </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Big primary call-to-action at the top of the Arena - tells the player
 *  how to actually enter the fighting (which lives in the Vault). */
function HeroCTA({ isConnected, hasMine, onTapSend }: { isConnected: boolean; hasMine: boolean; onTapSend: () => void }) {
  return (
    <div className="gs-panel p-3 backdrop-blur-sm" style={{ borderColor: "var(--accent-gold)" }}>
      <div className="flex items-center gap-3">
        <div className="shrink-0 w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center bg-[var(--accent-red)] border-2 border-black text-white font-black text-lg shadow-[2px_2px_0_0_#000]">
          ⚔
        </div>
        <div className="flex-1 min-w-0">
          <p className="gs-scene-title text-[11px] sm:text-[13px] tracking-[0.18em] leading-tight">
            {hasMine ? "Got a battle running?" : "Enter the Arena"}
          </p>
          <p className="text-[7px] sm:text-[8px] uppercase tracking-widest text-[var(--text-muted)] mt-1">
            {hasMine
              ? "Scroll down to your battles - they need attention"
              : "Pick a fighter in the Vault and send them to fight"}
          </p>
        </div>
        <button
          type="button"
          onClick={onTapSend}
          disabled={!isConnected}
          className="gs-btn gs-btn-gold shrink-0 px-3 py-2 text-[10px]"
        >
          Open Vault
        </button>
      </div>
    </div>
  );
}

function Section({
  title, subtitle, children,
}: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-baseline justify-between mb-2 px-1">
        <p className="gs-scene-title text-[10px] tracking-[0.3em]">{title}</p>
        <p className="text-[7px] uppercase tracking-widest text-[var(--text-muted)]">{subtitle}</p>
      </div>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

/** Visual battle card — TWO cock sprites facing off, like the legacy
 *  /arena page but reskinned to the new SNES panel-bevel aesthetic.
 *  Used for MINE + OPEN battles. Live/history use the compact BattleRow
 *  below so the scroll stays manageable.
 *
 *  Layout:
 *    ┌────────────────────────────────────────────────┐
 *    │ [STATE]  [#challengeId]              [YOU]     │
 *    │ ┌────┐                          ┌────┐         │
 *    │ │spr.│  name·LV·MNT      VS     │spr.│name·LV  │
 *    │ └────┘                          └────┘         │
 *    └────────────────────────────────────────────────┘ */
function BattleCard({
  c, mine, meta, onTap,
}: { c: ChallengeData; mine: boolean; meta: FighterLookup; onTap: () => void }) {
  const stateLabel = STATE_LABEL[c.state] ?? "?";
  const stateColor = STATE_COLOR[c.state] ?? "var(--text-muted)";
  const hasOpponent = c.cock2Id !== 0n;
  const f1 = meta.get(c.cock1Id.toString());
  const f2 = hasOpponent ? meta.get(c.cock2Id.toString()) : undefined;

  return (
    <button
      type="button"
      onClick={onTap}
      className="gs-panel w-full text-left p-3 transition-all hover:-translate-y-px"
      style={mine ? { borderColor: "var(--accent-gold)" } : undefined}
    >
      {/* Header strip - state + battle id + YOU badge */}
      <div className="flex items-center gap-2 mb-2">
        <span
          className="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 border-2 border-black shadow-[2px_2px_0_0_#000]"
          style={{ background: stateColor, color: "#000" }}
        >
          {stateLabel}
        </span>
        <span className="text-[8px] uppercase tracking-widest text-[var(--text-muted)] font-black">
          BATTLE #{c.challengeId}
        </span>
        <span className="flex-1" />
        {mine && (
          <span className="text-[8px] font-black text-black bg-[var(--accent-gold)] px-1.5 py-0.5 border-2 border-black shadow-[1px_1px_0_0_#000]">
            YOU
          </span>
        )}
        <span className="text-[12px] text-[var(--accent-gold)]">▸</span>
      </div>

      {/* The fight stage row */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3">
        <CardFighter id={c.cock1Id} f={f1} align="left" />
        <div className="flex flex-col items-center px-1">
          <span className="vs-impact text-[16px] sm:text-[20px] font-black italic text-[var(--accent-red)] leading-none">VS</span>
        </div>
        {hasOpponent ? (
          <CardFighter id={c.cock2Id} f={f2} align="right" />
        ) : (
          <CardEmptySlot />
        )}
      </div>
    </button>
  );
}

function CardFighter({ id, f, align }: { id: bigint; f?: FighterMeta; align: "left" | "right" }) {
  const bg = f?.seed ? cockBgColor(f.seed, id) : "#1a1a1a";
  const lockedStr = f ? parseFloat(formatEther(f.lockedEth)).toFixed(2) : "—";
  const name = f?.name ?? `#${id}`;
  const level = f?.level ?? 0;
  return (
    <div className={`flex items-center gap-2 min-w-0 ${align === "right" ? "flex-row-reverse" : ""}`}>
      {/* Sprite tile w/ white pixel halo */}
      <div
        className="relative shrink-0 gs-tile-border overflow-hidden"
        style={{ width: 56, height: 56, background: bg }}
      >
        {f?.seed ? (
          <CockSprite seed={f.seed} tokenId={id} size={56} mode="idle" shadow={false} />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-[7px] tracking-widest text-[var(--text-muted)] animate-pulse">···</span>
          </div>
        )}
      </div>
      <div className={`flex-1 min-w-0 ${align === "right" ? "text-right" : "text-left"}`}>
        <p className="gs-scene-title text-[11px] tracking-[0.12em] truncate" title={name}>
          {name}
        </p>
        <div className={`flex items-center gap-1 mt-1 ${align === "right" ? "justify-end" : ""}`}>
          <span className="text-[7px] font-black px-1 py-0.5 bg-[var(--accent-red)] text-white border-2 border-black shadow-[1px_1px_0_0_#000]">
            LV {level}
          </span>
          <span className="text-[8px] font-black text-[var(--accent-gold)]">
            {lockedStr} MNT
          </span>
        </div>
      </div>
    </div>
  );
}

function CardEmptySlot() {
  return (
    <div className="flex items-center gap-2 min-w-0">
      <div
        className="shrink-0 flex items-center justify-center border-4 border-dashed border-[var(--text-muted)] bg-black/40"
        style={{ width: 56, height: 56 }}
      >
        <span className="text-[7px] uppercase tracking-widest text-[var(--text-muted)]">?</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="gs-scene-title text-[11px] tracking-[0.12em] text-[var(--text-muted)]">???</p>
        <p className="text-[7px] uppercase tracking-widest text-[var(--text-muted)] mt-1">awaiting challenger</p>
      </div>
    </div>
  );
}

function BattleRow({ c, mine, onTap }: { c: ChallengeData; mine: boolean; onTap: () => void }) {
  const stateLabel = STATE_LABEL[c.state] ?? "?";
  const stateColor = STATE_COLOR[c.state] ?? "var(--text-muted)";
  const hasOpponent = c.cock2Id !== 0n;
  return (
    <button
      type="button"
      onClick={onTap}
      className={`
        gs-panel w-full flex items-center gap-3 px-3 py-2.5
        transition-all hover:-translate-y-px text-left
        ${mine ? "" : ""}
      `}
      style={mine ? { borderColor: "var(--accent-gold)" } : undefined}
    >
      <span
        className="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 border-2 border-black shadow-[2px_2px_0_0_#000] shrink-0"
        style={{ background: stateColor, color: "#000" }}
      >
        {stateLabel}
      </span>
      <span className="text-[11px] font-black text-[var(--text-primary)] uppercase tracking-wider flex-1 min-w-0">
        #{c.cock1Id.toString()}
        <span className="vs-impact text-[var(--accent-red)] mx-1.5 italic">VS</span>
        {hasOpponent ? `#${c.cock2Id.toString()}` : "???"}
      </span>
      {mine && (
        <span className="text-[8px] font-black text-black bg-[var(--accent-gold)] px-1.5 py-0.5 border-2 border-black shadow-[1px_1px_0_0_#000] shrink-0">YOU</span>
      )}
      <span className="text-[8px] uppercase tracking-widest text-[var(--text-muted)] shrink-0">
        #{c.challengeId}
      </span>
      <span className="text-[10px] text-[var(--accent-gold)] shrink-0">▸</span>
    </button>
  );
}

/** Pecking Order — the leaderboard tab inside the Arena. Sorts every
 *  active cock by level (with locked-MNT tiebreak) or by locked stake.
 *  Mirrors SceneRanks's data fetch but drops its backdrop/title chrome
 *  since the Arena already provides those. */
function PeckingOrder({ onPick }: { onPick: (id: bigint) => void }) {
  const publicClient = usePublicClient();
  const [rankTab, setRankTab] = useState<"level" | "stake">("level");

  const { data: rows = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["arenaPeckingOrder", publicClient?.chain?.id],
    queryFn: async (): Promise<RankRow[]> => {
      if (!publicClient) return [];
      const cachedMax = readKnownMax();
      const upper = Math.min(Math.max(cachedMax + 32, 128), MAX_TOKEN_ID);
      const ids = Array.from({ length: upper + 1 }, (_, i) => BigInt(i));
      const out: RankRow[] = [];
      for (let start = 0; start < ids.length; start += RANKS_CHUNK) {
        const chunk = ids.slice(start, start + RANKS_CHUNK);
        const calls: Array<{ address: `0x${string}`; abi: typeof NFT_READ_ABI; functionName: "cocks" | "cockNames"; args: readonly [bigint] }> = [];
        for (const id of chunk) {
          calls.push({ address: CONTRACT_ADDRESSES.NFT, abi: NFT_READ_ABI, functionName: "cocks", args: [id] });
          calls.push({ address: CONTRACT_ADDRESSES.NFT, abi: NFT_READ_ABI, functionName: "cockNames", args: [id] });
        }
        const batch = await publicClient.multicall({
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          contracts: calls as any,
          allowFailure: true,
        });
        for (let i = 0; i < chunk.length; i++) {
          const r0 = batch[i * 2];
          const r1 = batch[i * 2 + 1];
          if (!r0 || r0.status !== "success") continue;
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const c = r0.result as any;
          const lockedEth = (c.lockedEth ?? c[0]) as bigint | undefined;
          const level = Number(c.level ?? c[2]);
          if (lockedEth == null || (level === 0 && lockedEth === 0n)) continue;
          const name = r1 && r1.status === "success" ? String(r1.result) : "";
          out.push({
            tokenId: chunk[i],
            seed: (c.seed ?? c[1]) as string,
            lockedEth,
            level,
            name: name || `#${chunk[i]}`,
          });
        }
      }
      return out;
    },
    enabled: Boolean(publicClient),
    staleTime: 5 * 60 * 1000,
  });

  const sortedByLevel = [...rows].sort((a, b) =>
    b.level !== a.level ? b.level - a.level : Number(b.lockedEth - a.lockedEth)
  );
  const sortedByStake = [...rows].sort((a, b) => Number(b.lockedEth - a.lockedEth));
  const list = rankTab === "level" ? sortedByLevel : sortedByStake;

  return (
    <div className="space-y-2">
      {/* sub-tab: BY LEVEL vs BY STAKE */}
      <div className="flex gap-1 justify-center mb-2">
        <button
          type="button"
          onClick={() => setRankTab("level")}
          className={`px-3 py-1 text-[8px] font-black uppercase tracking-widest border-2 border-black transition-all ${
            rankTab === "level"
              ? "bg-[var(--accent-gold)] text-black shadow-[2px_2px_0_0_#000]"
              : "bg-[#1a1a1a] text-[var(--text-muted)] hover:text-[var(--accent-gold)]"
          }`}
        >
          By Level
        </button>
        <button
          type="button"
          onClick={() => setRankTab("stake")}
          className={`px-3 py-1 text-[8px] font-black uppercase tracking-widest border-2 border-black transition-all ${
            rankTab === "stake"
              ? "bg-[var(--accent-gold)] text-black shadow-[2px_2px_0_0_#000]"
              : "bg-[#1a1a1a] text-[var(--text-muted)] hover:text-[var(--accent-gold)]"
          }`}
        >
          By Stake
        </button>
      </div>

      {isLoading && (
        <p className="gs-scene-title text-center text-[11px] tracking-[0.3em] animate-pulse py-4">
          Reading the chain…
        </p>
      )}
      {!isLoading && isError && (
        <div className="gs-panel text-center py-4 px-3 space-y-2">
          <p className="gs-scene-title text-[11px] tracking-[0.3em]" style={{ color: "var(--accent-red)" }}>
            RPC scan failed
          </p>
          <button type="button" onClick={() => refetch()} className="gs-btn gs-btn-gold mt-2 px-3 py-1.5 text-[10px]">
            Retry
          </button>
        </div>
      )}
      {!isLoading && !isError && list.length === 0 && (
        <div className="gs-panel text-center py-5 px-3">
          <p className="gs-scene-title text-[12px] tracking-[0.3em]">No fighters yet</p>
          <p className="text-[8px] uppercase tracking-widest text-[var(--text-muted)] mt-1">
            Be the first to hatch one.
          </p>
        </div>
      )}
      {list.map((row, i) => {
        const rankClass = i === 0 ? "rank-gold" : i === 1 ? "rank-silver" : i === 2 ? "rank-bronze" : "text-[var(--accent-gold)]";
        const bg = cockBgColor(row.seed, row.tokenId);
        return (
          <button
            key={row.tokenId.toString()}
            type="button"
            onClick={() => onPick(row.tokenId)}
            className="gs-panel w-full flex items-center gap-3 px-3 py-2 transition-all hover:-translate-y-px text-left"
          >
            <span className={`text-[12px] font-black tracking-widest w-7 text-right shrink-0 ${rankClass}`}>
              {i + 1}
            </span>
            {/* Mini sprite tile with white halo */}
            <div className="shrink-0 gs-tile-border overflow-hidden" style={{ width: 36, height: 36, background: bg }}>
              <CockSprite seed={row.seed} tokenId={row.tokenId} size={36} mode="idle" shadow={false} />
            </div>
            <span className="flex-1 min-w-0 text-[11px] font-black uppercase italic text-[var(--text-primary)] truncate">
              {row.name}
            </span>
            <span className="text-[8px] font-black px-1.5 py-0.5 bg-[var(--accent-red)] text-white border-2 border-black shadow-[1px_1px_0_0_#000] shrink-0">
              LV {row.level}
            </span>
            <span className="text-[8px] font-black text-[var(--accent-gold)] shrink-0 w-16 text-right">
              {parseFloat(formatEther(row.lockedEth)).toFixed(2)} MNT
            </span>
          </button>
        );
      })}
    </div>
  );
}
