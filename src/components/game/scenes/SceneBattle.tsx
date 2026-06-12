"use client";

/**
 * Battle scene - SNES-style fight screen. Reads everything for one
 * challenge via useBattleData (one multicall + chunked log scans) and
 * lays out a one-screen composition:
 *
 *   1. Phase strip at top: BATTLE #N · PHASE · countdown
 *   2. Fight stage: two cock sprites facing each other on the arena
 *      floor, with stat tags (name, LV, lockedMNT, alignment). The
 *      connected wallet's fighter gets a "YOU" badge; the winner
 *      (on a completed battle) gets a crown.
 *   3. Single dynamic status line: "Commit your secret moves" /
 *      "Waiting for opponent" / "Reveal time" / "Battle complete".
 *   4. One primary action button driven by the phase.
 *   5. Collapsible "Details" panel for the betting pool + replay /
 *      grid - the main fight stage stays uncluttered.
 *
 * The legacy /arena/[id] page still renders BattleDetailContent
 * untouched, so this scene's action wiring (accept / commit / reveal /
 * claim) hands off to that existing flow until we fully port them.
 */
import { useEffect, useMemo, useState } from "react";
import { useAccount, usePublicClient, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatEther } from "viem";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useGameState } from "@/hooks/useGameState";
import { useBattleData, BattlePhase, type BattleFighter } from "@/hooks/useBattleData";
import { useMyTokenIds } from "@/hooks/useMyTokenIds";
import { useCommitReveal } from "@/hooks/useCommitReveal";
import { encodeMoves } from "@/lib/move-encoding";
import { MoveInput } from "@/components/MoveInput";
import { CockSprite } from "../CockSprite";
import { BackdropArena } from "../backdrops/BackdropArena";
import { cockBgColor } from "@/sprites/render";
import { CONTRACT_ADDRESSES } from "@/config/contracts";
import { NFT_READ_ABI, CocksArenaABI, BETTING_READ_ABI, BETTING_WRITE_ABI } from "@/abis";

// Lazy-load the full BattleDetailContent for the "Details" drawer. It has
// the commit / reveal / bet UI we haven't fully ported yet.
const BattleDetailContent = dynamic(
  () => import("@/app/arena/[id]/BattleDetailContent").then((m) => ({ default: m.BattleDetailContent })),
  { ssr: false },
);

const PHASE_LABEL: Record<BattlePhase, string> = {
  [BattlePhase.None]: "UNKNOWN",
  [BattlePhase.Pending]: "OPEN",
  [BattlePhase.Accepted]: "LOCKED IN",
  [BattlePhase.HypePhase]: "BETTING",
  [BattlePhase.Resolving]: "REVEAL",
  [BattlePhase.Completed]: "COMPLETE",
  [BattlePhase.Cancelled]: "CANCELLED",
};
const PHASE_COLOR: Record<BattlePhase, string> = {
  [BattlePhase.None]: "var(--text-muted)",
  [BattlePhase.Pending]: "var(--accent-gold)",
  [BattlePhase.Accepted]: "var(--accent-gold)",
  [BattlePhase.HypePhase]: "var(--accent-red)",
  [BattlePhase.Resolving]: "var(--accent-red)",
  [BattlePhase.Completed]: "var(--text-muted)",
  [BattlePhase.Cancelled]: "var(--text-muted)",
};

function useCountdown(targetSec: bigint): number {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, []);
  const target = Number(targetSec);
  return Math.max(0, target - now);
}

function fmtCountdown(sec: number): string {
  if (sec <= 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function SceneBattle() {
  const { state, go } = useGameState();
  const { address } = useAccount();
  const rawId = state.params.id;
  const challengeId = rawId !== undefined ? Number(rawId) : NaN;
  const isValid = !Number.isNaN(challengeId) && challengeId >= 0;

  const { data, isLoading, isError, refetch } = useBattleData(isValid ? challengeId : null);
  // One panel open at a time. Each phase's primary action opens a
  // dedicated inline panel instead of the old catch-all details drawer.
  type PanelId = "accept" | "commit" | "reveal" | "claim" | "details";
  const [panel, setPanel] = useState<PanelId | null>(null);
  const toggle = (p: PanelId) => setPanel((cur) => (cur === p ? null : p));

  if (!isValid) {
    return (
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute inset-0"><BackdropArena /></div>
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/60 p-6 text-center">
          <p className="gs-scene-title text-[12px] tracking-[0.4em] text-[var(--accent-red)]">
            Missing battle id
          </p>
          <button type="button" onClick={() => go("arena")} className="gs-btn gs-btn-gold mt-2 px-4 py-2 text-[10px]">
            ◀ Back to arena
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0"><BackdropArena /></div>
      <div className="absolute inset-0 bg-black/40" />

      {/* Main one-screen composition. gs-scene-top clears the floating
          CockCard on desktop; gs-scene-bottom-pad clears the ActionBar. */}
      <div className="absolute inset-0 z-10 overflow-y-auto gs-scene-top gs-scene-bottom-pad">
        <div className="max-w-3xl mx-auto px-3 sm:px-4 space-y-3">
          {isLoading && !data && <LoadingStage />}
          {isError && (
            <div className="gs-panel p-4 text-center" style={{ borderColor: "var(--accent-red)" }}>
              <p className="gs-scene-title text-[11px] tracking-[0.3em]" style={{ color: "var(--accent-red)" }}>
                Could not load this battle
              </p>
            </div>
          )}
          {data && (
            <>
              <PhaseStrip data={data} />
              <FightStage data={data} address={address} />
              <StatusLine data={data} address={address} />
              <ActionPanel
                data={data}
                address={address}
                panel={panel}
                onToggle={toggle}
              />
              {panel === "accept" && (
                <AcceptChallengePanel
                  data={data}
                  onClose={() => setPanel(null)}
                  onAccepted={() => { setPanel(null); refetch(); }}
                />
              )}
              {panel === "commit" && (
                <CommitMovesPanel
                  data={data}
                  address={address}
                  onClose={() => setPanel(null)}
                  onCommitted={() => { setPanel(null); refetch(); }}
                />
              )}
              {panel === "reveal" && (
                <RevealMovesPanel
                  data={data}
                  onClose={() => setPanel(null)}
                  onRevealed={() => { setPanel(null); refetch(); }}
                />
              )}
              {panel === "claim" && (
                <ClaimPanel
                  data={data}
                  address={address}
                  onClose={() => setPanel(null)}
                />
              )}
              {panel === "details" && (
                <div className="gs-panel p-3">
                  {/* Lazy-loaded full details: betting pool + replay viewer.
                      `embedded` hides the duplicate title strip + hero VS +
                      status panel — SceneBattle already renders those. */}
                  <BattleDetailContent challengeId={data.challengeId} embedded />
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function LoadingStage() {
  return (
    <div className="gs-panel p-6 text-center">
      <p className="gs-scene-title text-[11px] tracking-[0.5em] animate-pulse">
        Waking the fighters…
      </p>
    </div>
  );
}

function PhaseStrip({ data }: { data: NonNullable<ReturnType<typeof useBattleData>["data"]> }) {
  const countdown = useCountdown(data.phase === BattlePhase.HypePhase ? data.hypeEndsAt : data.readyTimeoutAt);
  const showCountdown = (data.phase === BattlePhase.Accepted || data.phase === BattlePhase.HypePhase) && countdown > 0;
  return (
    <div className="gs-panel flex items-center gap-3 px-3 py-2">
      <span
        className="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 border-2 border-black shadow-[2px_2px_0_0_#000]"
        style={{ background: PHASE_COLOR[data.phase], color: "#000" }}
      >
        {PHASE_LABEL[data.phase]}
      </span>
      <span className="gs-scene-title text-[12px] tracking-[0.18em]">
        BATTLE #{data.challengeId}
      </span>
      <span className="flex-1" />
      {showCountdown && (
        <span className="text-[11px] font-black uppercase tracking-widest text-[var(--accent-red)] font-mono drop-shadow-[1px_1px_0_#000]">
          {fmtCountdown(countdown)}
        </span>
      )}
    </div>
  );
}

function FightStage({ data, address }: { data: NonNullable<ReturnType<typeof useBattleData>["data"]>; address?: `0x${string}` }) {
  return (
    <div className="gs-panel p-3 sm:p-4">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4">
        <FighterPanel fighter={data.fighter1} slot={1} isWinner={data.winnerSlot === 1} />
        <div className="flex flex-col items-center gap-1">
          <span className="vs-impact text-[20px] sm:text-[28px] font-black tracking-widest text-[var(--accent-red)] italic">VS</span>
          <span className="text-[7px] uppercase tracking-widest text-[var(--text-muted)]">battle</span>
        </div>
        {data.fighter2 ? (
          <FighterPanel fighter={data.fighter2} slot={2} isWinner={data.winnerSlot === 2} />
        ) : (
          <EmptyChallengerSlot />
        )}
      </div>
      {/* Owner badges */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4 mt-2">
        <div className="flex items-center justify-center gap-1.5">
          {data.fighter1.isMe && <YouBadge />}
        </div>
        <span />
        <div className="flex items-center justify-center gap-1.5">
          {data.fighter2?.isMe && <YouBadge />}
        </div>
      </div>
    </div>
  );
}

function FighterPanel({ fighter, slot, isWinner }: { fighter: BattleFighter; slot: 1 | 2; isWinner: boolean }) {
  const bg = fighter.seed ? cockBgColor(fighter.seed, fighter.cockId) : "#1a1a1a";
  return (
    <div className={`relative flex flex-col items-center gap-1.5 ${isWinner ? "" : ""}`}>
      {/* Sprite frame - chunky pixel border w/ white halo, matches Vault tiles */}
      <div
        className={`relative w-full aspect-square max-w-[140px] sm:max-w-[180px] ${
          isWinner
            ? "border-4 border-[var(--accent-gold)] shadow-[0_0_0_3px_var(--accent-gold),0_0_20px_rgba(255,204,0,0.5)]"
            : "gs-tile-border"
        }`}
        style={{ background: bg }}
      >
        {fighter.seed ? (
          <CockSprite seed={fighter.seed} tokenId={fighter.cockId} fill mode="idle" shadow={false} />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-[8px] uppercase tracking-widest text-[var(--text-muted)]">no seed</span>
          </div>
        )}
        {isWinner && (
          <div className="absolute -top-2 left-1/2 -translate-x-1/2 text-[14px] sm:text-[18px]" aria-hidden>
            👑
          </div>
        )}
        {fighter.ready && (
          <span className="absolute bottom-1 right-1 text-[7px] font-black uppercase tracking-widest bg-[var(--accent-gold)] text-black px-1 py-0.5 border border-black">
            READY
          </span>
        )}
      </div>
      {/* Stats */}
      <p className="text-[10px] sm:text-[11px] font-black uppercase italic text-[var(--accent-gold)] truncate max-w-full" title={fighter.name}>
        {fighter.name}
      </p>
      <div className="flex items-center gap-1 flex-wrap justify-center">
        <span className="text-[7px] font-black px-1 py-0.5 bg-[var(--accent-red)] text-white border border-black">
          LV {fighter.level}
        </span>
        {fighter.alignmentCode && (
          <span className="text-[7px] font-black px-1 py-0.5 bg-[var(--bg-light,#333)] text-[var(--accent-gold)] border border-black">
            {fighter.alignmentCode}
          </span>
        )}
      </div>
      <p className="text-[8px] font-black text-[var(--accent-gold)] tracking-widest">
        {parseFloat(formatEther(fighter.lockedEth)).toFixed(2)} MNT
      </p>
    </div>
  );
}

function EmptyChallengerSlot() {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative w-full aspect-square max-w-[140px] sm:max-w-[180px] border-4 border-dashed border-[var(--text-muted)] bg-black/40 flex items-center justify-center">
        <span className="text-[8px] uppercase tracking-widest text-[var(--text-muted)] text-center px-2">
          waiting<br />for<br />challenger
        </span>
      </div>
      <p className="text-[10px] font-black uppercase italic text-[var(--text-muted)]">???</p>
    </div>
  );
}

function YouBadge() {
  return (
    <span className="text-[7px] font-black uppercase tracking-widest bg-[var(--accent-gold)] text-black px-1.5 py-0.5 border border-black">
      YOU
    </span>
  );
}

function StatusLine({ data, address }: { data: NonNullable<ReturnType<typeof useBattleData>["data"]>; address?: `0x${string}` }) {
  const isFighter = Boolean(address && (
    data.fighter1.owner.toLowerCase() === address.toLowerCase() ||
    data.fighter2?.owner.toLowerCase() === address.toLowerCase()
  ));
  // Live timer for the phases that have a deadline. Accepted/HypePhase
  // both count toward something the player should care about, so we show
  // it RIGHT IN the status line (not just the tiny top strip).
  const countdownTarget =
    data.phase === BattlePhase.HypePhase ? data.hypeEndsAt
    : data.phase === BattlePhase.Accepted ? data.readyTimeoutAt
    : 0n;
  const secs = useCountdown(countdownTarget);
  const showTimer = (data.phase === BattlePhase.Accepted || data.phase === BattlePhase.HypePhase) && secs > 0;

  // Headline = WHAT is happening (plain English, no jargon). Sub = the
  // player's takeaway. "Hype phase" is the project's name for the
  // betting + secret-move window — so spell that out instead of
  // assuming the player remembers what "hype" means.
  let headline = "";
  let sub = "";
  switch (data.phase) {
    case BattlePhase.Pending:
      // isFighter here = the connected wallet OWNS the challenger cock.
      // The non-owner copy is phrased neutrally so a pure spectator
      // (no cocks at all) isn't told to do something as if it's theirs.
      if (isFighter) {
        headline = `${data.fighter1.name} is waiting for an opponent`;
        sub = "Anyone can accept with one of their fighters";
      } else {
        headline = "Open challenge";
        sub = "Anyone can accept this with a fighter";
      }
      break;
    case BattlePhase.Accepted:
      headline = "Both fighters are in";
      sub = isFighter
        ? "Lock your secret moves — betting opens after"
        : "Fighters are locking secret moves — betting opens next";
      break;
    case BattlePhase.HypePhase:
      // "Hype" = the open betting window. Say so.
      headline = "Betting is open";
      sub = isFighter
        ? "Make sure your secret moves are committed"
        : "Back a fighter before the timer runs out";
      break;
    case BattlePhase.Resolving:
      headline = "Revealing the moves";
      sub = isFighter ? "Reveal yours to settle the fight" : "The winner is being settled on-chain";
      break;
    case BattlePhase.Completed: {
      const winnerName = data.winnerSlot === 1 ? data.fighter1.name : data.fighter2?.name ?? "?";
      headline = `${winnerName} won`;
      sub = "Battle complete — replay + payouts below";
      break;
    }
    case BattlePhase.Cancelled:
      headline = "Battle cancelled";
      sub = "This challenge won't run";
      break;
    default:
      headline = "—";
      sub = "";
  }
  return (
    <div className="gs-panel-inset px-3 py-2.5 text-center space-y-1">
      <div className="flex items-center justify-center gap-2">
        <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-[var(--text-primary)] italic font-black">
          {headline}
        </p>
        {showTimer && (
          <span
            className="text-[10px] font-black font-mono px-1.5 py-0.5 border-2 border-black shadow-[1px_1px_0_0_#000] bg-[var(--accent-red)] text-white"
            title="Time left in this phase"
          >
            ⏱ {fmtCountdown(secs)}
          </span>
        )}
      </div>
      {sub && (
        <p className="text-[8px] sm:text-[9px] uppercase tracking-[0.18em] text-[var(--text-muted)] font-black">
          {sub}
        </p>
      )}
    </div>
  );
}

function ActionPanel({
  data, address, panel, onToggle,
}: {
  data: NonNullable<ReturnType<typeof useBattleData>["data"]>;
  address?: `0x${string}`;
  panel: "accept" | "commit" | "reveal" | "claim" | "details" | null;
  onToggle: (p: "accept" | "commit" | "reveal" | "claim" | "details") => void;
}) {
  const addrLc = address?.toLowerCase();
  const isF1 = Boolean(addrLc && data.fighter1.owner.toLowerCase() === addrLc);
  const isF2 = Boolean(addrLc && data.fighter2?.owner.toLowerCase() === addrLc);
  const isFighter = isF1 || isF2;
  const connected = Boolean(address);
  const myReady = isF1 ? data.fighter1.ready : isF2 ? Boolean(data.fighter2?.ready) : false;

  // Phase-specific primary action. Each opens a dedicated inline panel
  // (commit/reveal/claim/accept) — NOT the generic details drawer.
  let primary: { label: string; onTap: () => void; accent: string; disabled?: boolean } | null = null;
  switch (data.phase) {
    case BattlePhase.Pending:
      // No cancelChallenge on-chain — challenger just waits.
      primary = isFighter
        ? { label: "Waiting for an opponent…", onTap: () => {}, accent: "muted", disabled: true }
        : connected
          ? { label: panel === "accept" ? "✕ Close" : "⚔ Accept with one of my fighters", onTap: () => onToggle("accept"), accent: "gold" }
          : { label: "Connect a wallet to accept", onTap: () => {}, accent: "muted", disabled: true };
      break;
    case BattlePhase.Accepted:
      if (isFighter && !myReady) {
        primary = { label: panel === "commit" ? "✕ Close" : "🎮 Pick & lock my moves", onTap: () => onToggle("commit"), accent: "red" };
      } else if (isFighter && myReady) {
        primary = { label: "Moves locked — waiting for opponent", onTap: () => {}, accent: "gold", disabled: true };
      } else {
        primary = { label: "Betting opens soon…", onTap: () => {}, accent: "muted", disabled: true };
      }
      break;
    case BattlePhase.HypePhase:
      // Betting is the headline action for everyone (BettingPanel lives
      // in the details drawer). Fighters get a secondary manual-reveal.
      primary = { label: panel === "details" ? "✕ Close betting" : "💰 Place a bet", onTap: () => onToggle("details"), accent: "gold" };
      break;
    case BattlePhase.Resolving:
      primary = isFighter
        ? { label: panel === "reveal" ? "✕ Close" : "🎲 Reveal my moves", onTap: () => onToggle("reveal"), accent: "red" }
        : { label: "Settling the winner…", onTap: () => {}, accent: "muted", disabled: true };
      break;
    case BattlePhase.Completed:
      primary = { label: panel === "claim" ? "✕ Close" : (data.myBet ? "🏆 Claim my winnings" : "💸 Claim payouts"), onTap: () => onToggle("claim"), accent: "gold" };
      break;
    default:
      primary = null;
  }

  // Secondary actions per phase (manual reveal fallback during HypePhase).
  const showRevealFallback = data.phase === BattlePhase.HypePhase && isFighter;

  const btnClass = primary
    ? (primary.accent === "red" ? "gs-btn"
    :  primary.accent === "gold" ? "gs-btn gs-btn-gold"
    :  "gs-btn gs-btn-muted")
    : "";

  return (
    <div className="space-y-2">
      {primary && (
        <button
          type="button"
          onClick={primary.onTap}
          disabled={primary.disabled}
          className={`${btnClass} w-full h-[52px] text-[12px]`}
        >
          {primary.label}
        </button>
      )}
      {showRevealFallback && (
        <button
          type="button"
          onClick={() => onToggle("reveal")}
          className="gs-btn gs-btn-ghost w-full h-[36px] text-[9px]"
          title="The bot reveals automatically — only use this if your reveal is stuck"
        >
          {panel === "reveal" ? "✕ Close" : "🛟 Reveal my moves manually (if stuck)"}
        </button>
      )}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onToggle("details")}
          className="gs-btn gs-btn-ghost flex-1 h-[40px] text-[10px]"
        >
          {panel === "details" ? "▲ Hide details" : "▼ Pool · replay · history"}
        </button>
        <Link
          href={`/arena/${data.challengeId}`}
          className="gs-btn gs-btn-ghost h-[40px] flex items-center px-3 text-[10px] text-[var(--accent-gold)] no-underline"
          title="Open the legacy full-page view"
        >
          ↗ Full page
        </Link>
      </div>
    </div>
  );
}

interface MyCock {
  tokenId: bigint;
  seed: string;
  name: string;
  level: number;
  lockedEth: bigint;
  inBattle: boolean;
}

/**
 * Accept-an-open-challenge flow. THE missing piece — the new battle
 * screen had no way to actually put a fighter in. Lists the connected
 * wallet's available cocks, shows the MNT it costs to match the
 * challenger's locked stake (0 if your bird already out-stakes them,
 * else the shortfall + the 1% protocol fee — same math as the legacy
 * arena page), and fires acceptChallenge(challengeId, cockId){value}.
 */
function AcceptChallengePanel({
  data, onClose, onAccepted,
}: {
  data: NonNullable<ReturnType<typeof useBattleData>["data"]>;
  onClose: () => void;
  onAccepted: () => void;
}) {
  const publicClient = usePublicClient({ chainId: CONTRACT_ADDRESSES.chainId });
  const queryClient = useQueryClient();
  const { tokenIds, isLoading: idsLoading } = useMyTokenIds();
  const [picked, setPicked] = useState<bigint | null>(null);

  const challengerLocked = data.fighter1.lockedEth;
  const challengerCockId = data.fighter1.cockId;

  const { data: myCocks = [], isLoading: cocksLoading } = useQuery({
    queryKey: ["acceptMyCocks", publicClient?.chain?.id ?? 0, tokenIds.map(String)],
    queryFn: async (): Promise<MyCock[]> => {
      if (!publicClient || tokenIds.length === 0) return [];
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
      const out: MyCock[] = [];
      for (let i = 0; i < tokenIds.length; i++) {
        const r0 = res[i * 2];
        const r1 = res[i * 2 + 1];
        if (!r0 || r0.status !== "success") continue;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const c = r0.result as any;
        const name = r1 && r1.status === "success" ? String(r1.result) : `#${tokenIds[i]}`;
        out.push({
          tokenId: tokenIds[i],
          lockedEth: (c.lockedEth ?? c[0] ?? 0n) as bigint,
          seed: (c.seed ?? c[1] ?? "") as string,
          level: Number(c.level ?? c[2] ?? 1),
          inBattle: Boolean(c.inBattle ?? c[3] ?? false),
          name: name || `#${tokenIds[i]}`,
        });
      }
      return out;
    },
    enabled: Boolean(publicClient && tokenIds.length > 0),
    staleTime: 0,
  });

  // Eligible = owned, not already fighting, and not the challenger's own cock.
  const eligible = useMemo(
    () => myCocks.filter((c) => !c.inBattle && c.tokenId !== challengerCockId),
    [myCocks, challengerCockId]
  );

  const pickedCock = eligible.find((c) => c.tokenId === picked) ?? null;

  // Stake math (mirrors ArenaContent.handleAcceptChallenge):
  //  - your cock already stakes >= challenger → free to accept (value 0)
  //  - else you top up the shortfall + a 1% protocol fee on it
  const stake = useMemo(() => {
    if (!pickedCock) return null;
    if (pickedCock.lockedEth >= challengerLocked) {
      return { valueWei: 0n, label: "Matched — no extra MNT", matched: true };
    }
    const shortfall = challengerLocked - pickedCock.lockedEth;
    const fee = shortfall / 100n;
    const valueWei = shortfall + fee;
    return {
      valueWei,
      label: `Top-up ${parseFloat(formatEther(valueWei)).toFixed(4)} MNT (shortfall + 1% fee)`,
      matched: false,
    };
  }, [pickedCock, challengerLocked]);

  const { writeContract, data: txHash, isPending: isSigning, error: writeError } = useWriteContract();
  const { isLoading: isMining, isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  useEffect(() => {
    if (!isSuccess) return;
    queryClient.invalidateQueries({ queryKey: ["arenaChallenges"] });
    queryClient.invalidateQueries({ queryKey: ["battleData"] });
    onAccepted();
  }, [isSuccess, queryClient, onAccepted]);

  const confirm = () => {
    if (picked === null || !stake) return;
    writeContract({
      address: CONTRACT_ADDRESSES.ARENA,
      abi: CocksArenaABI as unknown as readonly unknown[],
      functionName: "acceptChallenge",
      args: [BigInt(data.challengeId), picked],
      value: stake.valueWei,
    } as unknown as Parameters<typeof writeContract>[0]);
  };

  const busy = isSigning || isMining;

  return (
    <div className="gs-panel p-3 space-y-3">
      <div className="flex items-center justify-between">
        <p className="gs-scene-title text-[11px] tracking-[0.22em]">Pick your fighter</p>
        <button
          type="button"
          onClick={onClose}
          className="text-[10px] font-black text-[var(--text-muted)] hover:text-[var(--accent-gold)] px-2 py-1"
        >
          ✕
        </button>
      </div>

      {(idsLoading || cocksLoading) && (
        <p className="text-center text-[9px] uppercase tracking-[0.3em] text-[var(--accent-gold)] font-black animate-pulse py-4">
          Reading your roster…
        </p>
      )}

      {!idsLoading && !cocksLoading && eligible.length === 0 && (
        <div className="gs-panel-inset text-center py-4 px-3 space-y-1">
          <p className="text-[9px] uppercase tracking-widest text-[var(--text-muted)] font-black">
            No eligible fighters
          </p>
          <p className="text-[8px] uppercase tracking-widest text-[var(--text-muted)]">
            All your cocks are already in battle, or you have none yet.
          </p>
        </div>
      )}

      {eligible.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {eligible.map((c) => {
            const sel = c.tokenId === picked;
            const bg = c.seed ? cockBgColor(c.seed, c.tokenId) : "#1a1a1a";
            return (
              <button
                key={c.tokenId.toString()}
                type="button"
                onClick={() => setPicked(c.tokenId)}
                className={`relative gs-panel p-1.5 text-left transition-all ${sel ? "" : "hover:-translate-y-px"}`}
                style={sel ? { borderColor: "var(--accent-gold)", boxShadow: "inset 0 0 0 2px rgba(255,204,0,0.6), 4px 4px 0 0 rgba(0,0,0,0.7)" } : undefined}
              >
                <div className="gs-tile-border overflow-hidden w-full aspect-square mb-1" style={{ background: bg }}>
                  {c.seed
                    ? <CockSprite seed={c.seed} tokenId={c.tokenId} fill mode="idle" shadow={false} />
                    : <div className="absolute inset-0 flex items-center justify-center text-[7px] text-[var(--text-muted)]">no seed</div>}
                </div>
                <p className="gs-scene-title text-[9px] tracking-[0.1em] truncate" title={c.name}>{c.name}</p>
                <div className="flex items-center gap-1 mt-0.5">
                  <span className="text-[7px] font-black px-1 py-0.5 bg-[var(--accent-red)] text-white border border-black">LV {c.level}</span>
                  <span className="text-[7px] font-black text-[var(--accent-gold)] ml-auto">
                    {parseFloat(formatEther(c.lockedEth)).toFixed(2)} MNT
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {pickedCock && stake && (
        <div className="gs-panel-inset px-3 py-2 space-y-1">
          <p className="text-[8px] uppercase tracking-widest text-[var(--text-muted)] font-black">
            Cost to accept
          </p>
          <p
            className="text-[10px] font-black uppercase tracking-wider"
            style={{ color: stake.matched ? "var(--accent-gold)" : "var(--text-primary)" }}
          >
            {stake.label}
          </p>
          <p className="text-[7px] uppercase tracking-widest text-[var(--text-muted)]">
            {data.fighter1.name} staked {parseFloat(formatEther(challengerLocked)).toFixed(2)} MNT
          </p>
        </div>
      )}

      {writeError && (
        <p className="text-[8px] uppercase tracking-wider text-[var(--accent-red)] text-center">
          {writeError.message.includes("User rejected") ? "Transaction rejected." : "Transaction failed — check your wallet."}
        </p>
      )}

      <button
        type="button"
        onClick={confirm}
        disabled={picked === null || busy}
        className="gs-btn gs-btn-gold w-full h-[48px] text-[12px]"
      >
        {isSigning ? "SIGN IN WALLET…"
          : isMining ? "ACCEPTING…"
          : picked === null ? "Select a fighter"
          : stake?.matched ? "⚔ Accept (free match)"
          : `⚔ Accept · ${stake ? parseFloat(formatEther(stake.valueWei)).toFixed(4) : "0"} MNT`}
      </button>
    </div>
  );
}

/**
 * Commit-moves (setReady) flow. Was legacy-arena-only. The fighter picks
 * 10 moves on the 4×4 grid; we keccak256-commit them locally (salt kept
 * in localStorage as a manual-reveal backup), send setReady(commitment),
 * then fire-and-forget POST the moves+salt to the reveal bot so it can
 * auto-reveal once both sides have committed.
 */
function CommitMovesPanel({
  data, address, onClose, onCommitted,
}: {
  data: NonNullable<ReturnType<typeof useBattleData>["data"]>;
  address?: `0x${string}`;
  onClose: () => void;
  onCommitted: () => void;
}) {
  const { prepareCommit } = useCommitReveal();
  const addrLc = address?.toLowerCase();
  const isP1 = Boolean(addrLc && data.fighter1.owner.toLowerCase() === addrLc);
  const myCockId = isP1 ? data.fighter1.cockId : (data.fighter2?.cockId ?? 0n);

  const [step, setStep] = useState<"pick" | "working" | "error">("pick");
  const [errMsg, setErrMsg] = useState("");
  const { writeContract, data: txHash, isPending: isSigning, error: writeError } = useWriteContract();
  const { isLoading: isMining, isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  useEffect(() => {
    if (isSuccess) onCommitted();
  }, [isSuccess, onCommitted]);

  useEffect(() => {
    if (writeError) {
      setErrMsg(writeError.message.includes("User rejected") ? "You rejected the transaction." : "Transaction failed.");
      setStep("error");
    }
  }, [writeError]);

  const onConfirm = (moves: number[]) => {
    if (moves.length !== 10) return;
    setStep("working");
    try {
      const encoded = encodeMoves(moves);
      const { commitment, salt } = prepareCommit(data.challengeId, Number(myCockId), encoded);
      writeContract({
        address: CONTRACT_ADDRESSES.ARENA,
        abi: CocksArenaABI as unknown as readonly unknown[],
        functionName: "setReady",
        args: [BigInt(data.challengeId), commitment],
      });
      // Hand moves+salt to the reveal bot (non-critical — localStorage
      // backup + the manual-reveal panel cover a bot failure).
      try {
        const url = `${window.location.origin}/.netlify/functions/submit-moves`;
        fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ challengeId: data.challengeId, cockId: Number(myCockId), moves: encoded, salt }),
          keepalive: true,
        }).catch(() => {});
      } catch { /* ignore */ }
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Could not prepare your commitment.");
      setStep("error");
    }
  };

  const busy = step === "working" || isSigning || isMining;

  return (
    <div className="gs-panel p-3 space-y-3">
      <div className="flex items-center justify-between">
        <p className="gs-scene-title text-[11px] tracking-[0.22em]">Lock your secret moves</p>
        <button type="button" onClick={onClose} className="text-[10px] font-black text-[var(--text-muted)] hover:text-[var(--accent-gold)] px-2 py-1">✕</button>
      </div>
      <p className="text-[8px] uppercase tracking-widest text-[var(--text-muted)] text-center">
        Trace 10 moves on the grid. They stay secret (hashed on-chain) until the reveal.
      </p>

      {step === "error" && (
        <div className="gs-panel-inset px-3 py-2 text-center space-y-2">
          <p className="text-[9px] uppercase tracking-wider text-[var(--accent-red)] font-black">{errMsg}</p>
          <p className="text-[7px] uppercase tracking-widest text-[var(--text-muted)]">
            Your moves are saved locally — close and reopen to retry.
          </p>
        </div>
      )}

      {busy && (
        <p className="text-center text-[10px] uppercase tracking-[0.3em] text-[var(--accent-gold)] font-black animate-pulse py-6">
          {isMining ? "Locking on-chain…" : isSigning ? "Confirm in your wallet…" : "Sealing your moves…"}
        </p>
      )}

      {step === "pick" && !busy && (
        <div className="flex justify-center">
          <MoveInput isPlayer1={isP1} onConfirm={onConfirm} onCancel={onClose} disabled={busy} />
        </div>
      )}
    </div>
  );
}

/**
 * Manual reveal fallback. The bot normally reveals automatically once
 * both fighters have committed; this is the "if it's stuck" lever. We
 * read the salt+moves we stashed at commit time from localStorage and
 * call revealMoves(challengeId, cockId, moves, salt).
 */
function RevealMovesPanel({
  data, onClose, onRevealed,
}: {
  data: NonNullable<ReturnType<typeof useBattleData>["data"]>;
  onClose: () => void;
  onRevealed: () => void;
}) {
  const { getStoredCommit, clearStoredCommit } = useCommitReveal();
  const stored = getStoredCommit(data.challengeId);
  const { writeContract, data: txHash, isPending: isSigning, error: writeError } = useWriteContract();
  const { isLoading: isMining, isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  useEffect(() => {
    if (!isSuccess) return;
    clearStoredCommit(data.challengeId);
    onRevealed();
  }, [isSuccess, clearStoredCommit, data.challengeId, onRevealed]);

  const reveal = () => {
    if (!stored) return;
    writeContract({
      address: CONTRACT_ADDRESSES.ARENA,
      abi: CocksArenaABI as unknown as readonly unknown[],
      functionName: "revealMoves",
      args: [BigInt(data.challengeId), BigInt(stored.cockId), stored.moves, stored.salt],
    });
  };

  const busy = isSigning || isMining;

  return (
    <div className="gs-panel p-3 space-y-3">
      <div className="flex items-center justify-between">
        <p className="gs-scene-title text-[11px] tracking-[0.22em]">Reveal my moves</p>
        <button type="button" onClick={onClose} className="text-[10px] font-black text-[var(--text-muted)] hover:text-[var(--accent-gold)] px-2 py-1">✕</button>
      </div>
      {!stored ? (
        <div className="gs-panel-inset px-3 py-3 text-center space-y-1">
          <p className="text-[9px] uppercase tracking-wider text-[var(--text-muted)] font-black">
            Nothing to reveal here
          </p>
          <p className="text-[7px] uppercase tracking-widest text-[var(--text-muted)]">
            No saved moves on this device. The reveal bot handles it automatically — only this
            browser can manually reveal moves it committed.
          </p>
        </div>
      ) : (
        <>
          <p className="text-[8px] uppercase tracking-widest text-[var(--text-muted)] text-center">
            The bot reveals for you automatically. Use this only if the battle is stuck waiting.
          </p>
          {writeError && (
            <p className="text-[8px] uppercase tracking-wider text-[var(--accent-red)] text-center">
              {writeError.message.includes("User rejected") ? "Transaction rejected." : "Reveal failed — it may already be revealed."}
            </p>
          )}
          <button type="button" onClick={reveal} disabled={busy} className="gs-btn w-full h-[48px] text-[12px]">
            {isSigning ? "SIGN IN WALLET…" : isMining ? "REVEALING…" : "🎲 Reveal my moves now"}
          </button>
        </>
      )}
    </div>
  );
}

/**
 * Payout panel for a Completed battle. Two independent levers:
 *  - claimBet(challengeId): if the connected wallet bet on the winner.
 *  - withdraw(): pulls any pending balance (refunded stakes, winner
 *    proceeds) the Betting escrow is holding for this address.
 */
function ClaimPanel({
  data, address, onClose,
}: {
  data: NonNullable<ReturnType<typeof useBattleData>["data"]>;
  address?: `0x${string}`;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { data: pendingWei } = useReadContract({
    address: CONTRACT_ADDRESSES.BETTING,
    abi: BETTING_READ_ABI as unknown as readonly unknown[],
    functionName: "pendingWithdrawals",
    args: address ? [address] : undefined,
    query: { enabled: Boolean(address) },
  });
  const pending = (pendingWei as bigint | undefined) ?? 0n;
  const hasPending = pending > 0n;
  const hasBet = Boolean(data.myBet);

  const { writeContract, data: txHash, isPending: isSigning, error: writeError } = useWriteContract();
  const { isLoading: isMining, isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  useEffect(() => {
    if (!isSuccess) return;
    queryClient.invalidateQueries({ queryKey: ["battleData"] });
  }, [isSuccess, queryClient]);

  const claimBet = () => writeContract({
    address: CONTRACT_ADDRESSES.BETTING,
    abi: BETTING_WRITE_ABI as unknown as readonly unknown[],
    functionName: "claimBet",
    args: [BigInt(data.challengeId)],
  });
  const withdraw = () => writeContract({
    address: CONTRACT_ADDRESSES.BETTING,
    abi: BETTING_WRITE_ABI as unknown as readonly unknown[],
    functionName: "withdraw",
    args: [],
  });

  const busy = isSigning || isMining;

  return (
    <div className="gs-panel p-3 space-y-3">
      <div className="flex items-center justify-between">
        <p className="gs-scene-title text-[11px] tracking-[0.22em]">Payouts</p>
        <button type="button" onClick={onClose} className="text-[10px] font-black text-[var(--text-muted)] hover:text-[var(--accent-gold)] px-2 py-1">✕</button>
      </div>

      {!address && (
        <p className="gs-panel-inset px-3 py-3 text-center text-[9px] uppercase tracking-widest text-[var(--text-muted)] font-black">
          Connect a wallet to claim
        </p>
      )}

      {address && (
        <>
          {/* Bet winnings */}
          <div className="gs-panel-inset px-3 py-2.5 space-y-2">
            <p className="text-[8px] uppercase tracking-widest text-[var(--text-muted)] font-black">Bet winnings</p>
            {hasBet ? (
              <>
                <p className="text-[9px] uppercase tracking-wider text-[var(--text-primary)]">
                  You bet on {data.myBet!.outcome === 1 ? data.fighter1.name : (data.fighter2?.name ?? "fighter 2")}.
                  Claim if it won.
                </p>
                <button type="button" onClick={claimBet} disabled={busy} className="gs-btn gs-btn-gold w-full h-[42px] text-[11px]">
                  {busy ? "WORKING…" : "🏆 Claim bet winnings"}
                </button>
              </>
            ) : (
              <p className="text-[8px] uppercase tracking-widest text-[var(--text-muted)]">
                You didn&apos;t bet on this battle.
              </p>
            )}
          </div>

          {/* Escrow balance (refunds / proceeds) */}
          <div className="gs-panel-inset px-3 py-2.5 space-y-2">
            <p className="text-[8px] uppercase tracking-widest text-[var(--text-muted)] font-black">Withdrawable balance</p>
            <p className="text-[12px] font-black text-[var(--accent-gold)]">
              {parseFloat(formatEther(pending)).toFixed(4)} MNT
            </p>
            <button
              type="button"
              onClick={withdraw}
              disabled={busy || !hasPending}
              className="gs-btn gs-btn-gold w-full h-[42px] text-[11px]"
            >
              {busy ? "WORKING…" : hasPending ? "💸 Withdraw to wallet" : "Nothing to withdraw"}
            </button>
          </div>

          {writeError && (
            <p className="text-[8px] uppercase tracking-wider text-[var(--accent-red)] text-center">
              {writeError.message.includes("User rejected") ? "Transaction rejected." : "Transaction failed — you may have already claimed."}
            </p>
          )}
        </>
      )}
    </div>
  );
}
