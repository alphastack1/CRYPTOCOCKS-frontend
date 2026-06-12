"use client";

/**
 * Persistent header card. Always visible at the top of the GameShell -
 * the player's emotional anchor across every scene.
 *
 * Renders one of four visual states based on the `status` prop:
 *   - "disconnected" → "Connect to play" placeholder
 *   - "loading"      → skeleton with pulsing bars (no jarring empty state)
 *   - "empty"        → "No fighter / hatch one" CTA
 *   - "ready"        → mini sprite + name + chips + stat bars
 */
import { CockSprite } from "./CockSprite";
import { formatEther } from "viem";
import type { ActiveCockData } from "@/hooks/useActiveCock";
import { ALIGNMENT_CODES } from "@/config/contracts";
import { cockBgColor } from "@/sprites/render";

export type CockCardStatus = "disconnected" | "loading" | "empty" | "ready";

interface CockCardProps {
  cock: ActiveCockData | null;
  status: CockCardStatus;
  onCardTap?: () => void;
  /** Tiny vs full layout - full has bigger sprite and bars. Default: tiny. */
  variant?: "tiny" | "full";
}

export function CockCard({ cock, status, onCardTap, variant = "tiny" }: CockCardProps) {
  const spriteSize = variant === "full" ? 96 : 56;

  if (status !== "ready" || !cock) {
    return <PlaceholderCard status={status} spriteSize={spriteSize} />;
  }

  const align = cock.alignment !== undefined ? ALIGNMENT_CODES[cock.alignment] : null;
  const hasCustomName = Boolean(cock.name);
  const displayName = hasCustomName ? cock.name! : `#${cock.tokenId.toString()}`;
  const lockedStr = parseFloat(formatEther(cock.lockedEth)).toFixed(2);
  // Use the cock's on-chain BG color as the thumbnail tile background so
  // the mini sprite reads the same as it does on OpenSea / tokenURI.
  const tileBg = cockBgColor(cock.seed, cock.tokenId);

  return (
    <button
      type="button"
      onClick={onCardTap}
      className="w-full flex items-center gap-3 px-3 py-2 hover:bg-[rgba(255,204,0,0.04)] transition-colors text-left"
      style={{ background: "linear-gradient(180deg, #2b2b2b 0%, #181818 100%)" }}
      aria-label={`Active fighter: ${displayName}`}
    >
      {/* Mini sprite tile - tinted with the cock's on-chain BG color */}
      <div
        className="relative shrink-0 overflow-hidden gs-tile-border"
        style={{ width: spriteSize, height: spriteSize, background: tileBg }}
      >
        <CockSprite seed={cock.seed} tokenId={cock.tokenId} size={spriteSize} mode="idle" shadow={false} />
      </div>

      {/* Right column: name + chips + bars */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className="gs-scene-title text-[11px] tracking-[0.16em] truncate max-w-[140px]"
            title={displayName}
          >
            {displayName}
          </span>
          {hasCustomName && (
            <span className="text-[8px] font-black text-[var(--text-muted)]">#{cock.tokenId.toString()}</span>
          )}
        </div>
        <div className="flex items-center gap-1 mt-1">
          <span className="text-[8px] font-black px-1 py-0.5 bg-[var(--accent-red)] text-white border-2 border-black shadow-[1px_1px_0_0_#000]">
            LV {cock.level}
          </span>
          {align && (
            <span className="text-[8px] font-black px-1 py-0.5 bg-[#1a1a1a] text-[var(--accent-gold)] border-2 border-black shadow-[1px_1px_0_0_#000]">
              {align}
            </span>
          )}
          {cock.inBattle && (
            <span className="text-[8px] font-black px-1 py-0.5 bg-[var(--accent-red)] text-white border-2 border-black shadow-[1px_1px_0_0_#000] animate-pulse">
              IN BATTLE
            </span>
          )}
          <span className="text-[8px] font-black text-[var(--accent-gold)] ml-auto">
            {lockedStr} MNT
          </span>
        </div>
        {/* Three labelled stat bars: mood, energy, grit. Stack the label
            (M / E / G) inline with the bar so you can read at a glance
            which stat is which without a tooltip. */}
        <div className="flex items-stretch gap-1.5 mt-1.5">
          <LabelledBar letter="M" full="Mood"   value={cock.mood}   color="var(--accent-blue,#00a2ff)" />
          <LabelledBar letter="E" full="Energy" value={cock.energy} color="var(--accent-gold)" />
          <LabelledBar letter="G" full="Grit"   value={cock.grit}   color="var(--accent-red)" />
        </div>
      </div>
    </button>
  );
}

/** Loading / empty / disconnected placeholder - same footprint as the loaded
 *  card so the layout doesn't shift when data resolves. */
function PlaceholderCard({ status, spriteSize }: { status: CockCardStatus; spriteSize: number }) {
  const headline =
    status === "disconnected" ? "Insert coin"
    : status === "loading" ? "Loading…"
    : "No fighter";
  const sub =
    status === "disconnected" ? "Connect wallet to play"
    : status === "loading" ? "Waking your cock…"
    : "Hatch one to begin";
  const isLoading = status === "loading";

  return (
    <div
      className="w-full flex items-center gap-3 px-3 py-2"
      style={{ background: "linear-gradient(180deg, #2b2b2b 0%, #181818 100%)" }}
    >
      {/* Sprite slot - pulsing while loading, '?' otherwise */}
      <div
        className={`flex items-center justify-center bg-black border-2 border-[#2a2a2a] ${isLoading ? "animate-pulse" : ""}`}
        style={{ width: spriteSize, height: spriteSize }}
      >
        {isLoading ? (
          <span className="text-[8px] tracking-[0.3em] text-[var(--accent-gold)] font-mono">···</span>
        ) : (
          <span className="text-[var(--text-muted)] text-2xl">?</span>
        )}
      </div>

      {/* Right column */}
      <div className="flex-1 min-w-0">
        <div className={`text-[10px] font-black uppercase ${isLoading ? "text-[var(--accent-gold)]" : "text-[var(--text-muted)]"} ${isLoading ? "animate-pulse" : ""}`}>
          {headline}
        </div>
        <div className="text-[8px] uppercase text-[var(--text-muted)] tracking-widest mt-0.5">
          {sub}
        </div>
        {/* Skeleton labelled bars so the row height matches the loaded card */}
        <div className="flex items-stretch gap-1.5 mt-1.5">
          <SkeletonBar pulse={isLoading} letter="M" />
          <SkeletonBar pulse={isLoading} letter="E" />
          <SkeletonBar pulse={isLoading} letter="G" />
        </div>
      </div>
    </div>
  );
}

/** Labelled stat bar - single-letter chip + 8px filled bar + percent.
 *  Tight enough to fit 3 across at 320px viewport, but legible at desktop. */
function LabelledBar({ letter, full, value, color }: { letter: string; full: string; value: number; color: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="flex-1 min-w-0 flex items-center gap-1" title={`${full}: ${pct}/100`}>
      <span
        aria-hidden
        className="text-[8px] font-black tracking-wider leading-none px-1 py-0.5 border border-black"
        style={{ color: "#000", background: color }}
      >
        {letter}
      </span>
      <div className="flex-1 h-2 bg-black border border-[var(--bg-light,#444)] overflow-hidden">
        <div className="h-full transition-all duration-300" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

function SkeletonBar({ pulse, letter }: { pulse: boolean; letter: string }) {
  return (
    <div className="flex-1 min-w-0 flex items-center gap-1">
      <span
        aria-hidden
        className={`text-[8px] font-black tracking-wider leading-none px-1 py-0.5 border border-black bg-[var(--bg-light,#444)] text-[var(--text-muted)] ${pulse ? "animate-pulse" : ""}`}
      >
        {letter}
      </span>
      <div className="flex-1 h-2 bg-black border border-[var(--bg-light,#444)] overflow-hidden">
        <div
          className={`h-full bg-[var(--bg-light,#444)] ${pulse ? "animate-pulse" : ""}`}
          style={{ width: pulse ? "60%" : "0%" }}
        />
      </div>
    </div>
  );
}
