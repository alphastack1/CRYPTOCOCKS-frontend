"use client";

/**
 * Shared care-scene shell used by Feed / Groom / Train. Same composition
 * across all three:
 *
 *   1. Backdrop (passed in, fills the scene canvas)
 *   2. Cock sprite (anchored lower-centre, same as SceneCoop)
 *   3. Stage status banner (left side of canvas, on the wall)
 *   4. RPS picker dock (bottom of canvas, above the ActionBar)
 *   5. Floating +ENERGY / +MOOD / +GRIT delta after a successful action
 *
 * The scene drives the care state machine via useCareActions(tokenId). The
 * RPS picker is inline (not modal) so the experience reads as one cohesive
 * "step into the kitchen and feed your cock" act rather than "open a menu".
 */
import { useEffect, useState } from "react";
import { CockSprite, type SpriteMode } from "../CockSprite";
import { useCareActions, type CareAction, type RpsChoice } from "@/hooks/useCareActions";
import type { ActiveCockData } from "@/hooks/useActiveCock";

interface SceneCareProps {
  cock: ActiveCockData | null;
  action: CareAction;
  /** Backdrop component for the scene (Kitchen / Bath / Gym). */
  Backdrop: React.ComponentType<{ className?: string }>;
  /** Display verb - "Feeding" / "Grooming" / "Training". */
  verb: string;
  /** Stat color (gold/blue/red) for buttons and delta text. */
  accent: string;
  /** Sprite mode to play while the action is pending - visual feedback. */
  busyMode: SpriteMode;
  /** Sprite mode to play on success reveal. */
  winMode?: SpriteMode;
  /** Picker prompt ("Pick your snack" / "Pick your tool" / "Pick your move"). */
  prompt?: string;
  /**
   * 3 theme-skinned choices, ordered so index 0/1/2 maps to RPS 0/1/2 for
   * the contract. Each carries an icon (pixel SVG) and a short label.
   */
  choices: readonly [CareChoice, CareChoice, CareChoice];
}

export interface CareChoice {
  /** Short uppercase label shown in the button. */
  label: string;
  /** Optional 1-2 word context line. */
  sub?: string;
  /** Pixel-style SVG icon component. */
  icon: React.ComponentType;
}

const READY_KEY: Record<CareAction, "feedReady" | "groomReady" | "trainReady"> = {
  0: "feedReady",
  1: "groomReady",
  2: "trainReady",
};

export function SceneCare({ cock, action, Backdrop, verb, accent, busyMode, winMode = "win", prompt = "Pick your move", choices }: SceneCareProps) {
  const tokenId = cock?.tokenId ?? null;
  const { vitals, isOwner, isBusy, isSigning, isWaiting, isRefreshing, lastDelta, invoke, clearDelta } =
    useCareActions(tokenId);

  const [rps, setRps] = useState<RpsChoice>(0);

  // After a successful action: hold the win/delta state for ~3.5s, then
  // clear so the player can act again (or another tab refresh comes in).
  useEffect(() => {
    if (!lastDelta) return;
    const t = setTimeout(() => clearDelta(), 3500);
    return () => clearTimeout(t);
  }, [lastDelta, clearDelta]);

  const ready = vitals ? vitals[READY_KEY[action]] : false;
  const disabled = !cock || !vitals || !isOwner || !ready || isBusy;

  // Sprite mode pick: busy -> busyMode, delta showing -> winMode, else idle
  const spriteMode: SpriteMode = isBusy ? busyMode : lastDelta ? winMode : "idle";

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Backdrop */}
      <div className="absolute inset-0">
        <Backdrop />
      </div>

      {/* Status banner on the wall — only on mobile where the topbar / wallet
          chip live in the stacked column ABOVE the scene canvas. On desktop
          the floating CockCard + wallet chip occupy these corners so we
          hide both and let the action button + dock prompt carry the
          "ready / done today / streak" cues instead. */}
      {vitals && (
        <div className="absolute top-2 left-2 gs-panel px-2 py-1 z-10 md:hidden">
          <p className="text-[7px] uppercase tracking-[0.2em] text-[var(--text-muted)] leading-none">
            {ready ? "ready today" : "done today"}
          </p>
          <p className="gs-scene-title text-[9px] tracking-[0.2em] leading-tight mt-1" style={{ color: accent, textShadow: "2px 2px 0 rgba(0,0,0,0.6)" }}>
            {verb}
          </p>
        </div>
      )}
      {vitals && vitals.streak > 0 && (
        <div className="absolute top-2 right-2 gs-panel px-2 py-1 z-10 md:hidden">
          <p className="text-[7px] uppercase tracking-[0.2em] text-[var(--text-muted)] leading-none">streak</p>
          <p className="text-[10px] font-black text-[var(--accent-gold)] leading-tight mt-0.5">{vitals.streak}d</p>
        </div>
      )}

      {/* Cock sprite - anchored above the care picker dock + ActionBar
          on desktop. .gs-care-cock-floor CSS handles the breakpoint shift
          so the cock never overlaps the bottom HUD. */}
      {cock ? (
        <div
          className="absolute left-1/2 -translate-x-1/2 z-[5] gs-care-cock-floor"
          style={{
            width: "clamp(150px, 28vh, 380px)",
            height: "clamp(150px, 28vh, 380px)",
          }}
        >
          <CockSprite
            seed={cock.seed}
            tokenId={cock.tokenId}
            fill
            mode={spriteMode}
          />
        </div>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/40 z-10">
          <p className="text-[10px] uppercase tracking-[0.3em] text-[var(--accent-gold)] font-black">
            No fighter
          </p>
          <p className="text-[8px] uppercase text-[var(--text-muted)] tracking-widest text-center px-4">
            hatch a cock first
          </p>
        </div>
      )}

      {/* Floating stat-delta reveal */}
      {lastDelta && (
        <div
          className="absolute z-20 pointer-events-none animate-pop"
          style={{
            left: "50%",
            top: "30%",
            transform: "translateX(-50%)",
            color: accent,
            textShadow: "0 0 6px rgba(0,0,0,0.9), 0 0 2px rgba(0,0,0,0.9)",
          }}
        >
          <p className="text-[28px] font-black tracking-wider italic">
            {lastDelta.amount >= 0 ? "+" : ""}{lastDelta.amount}
          </p>
          <p className="text-[8px] uppercase text-center tracking-[0.3em] -mt-1" style={{ color: accent }}>
            {lastDelta.stat}
          </p>
        </div>
      )}

      {/* Themed mini-game picker. Three choice buttons (the chosen
          theme-skin maps to RPS 0/1/2 for the contract). Tap one then
          confirm with the action button below. The dock has its own
          solid panel background so prompt + buttons read clearly
          without depending on the backdrop behind them. */}
      <div className="absolute left-1/2 -translate-x-1/2 z-10 px-2 py-2 gs-care-dock w-full max-w-md sm:max-w-lg">
       <div className="gs-panel p-2.5 backdrop-blur-sm">
        <div className="flex items-center justify-between mb-1.5 px-1">
          <span className="text-[7px] uppercase tracking-[0.25em] text-[var(--text-muted)] font-black">
            {ready ? "READY TODAY" : "DONE TODAY"}
          </span>
          <span className="gs-scene-title text-[10px] tracking-[0.22em]" style={{ color: accent, textShadow: "2px 2px 0 rgba(0,0,0,0.6)" }}>
            {verb.toUpperCase()}
          </span>
          {vitals && vitals.streak > 0 ? (
            <span className="text-[8px] uppercase font-black tracking-wider text-[var(--accent-gold)]">
              STREAK {vitals.streak}d
            </span>
          ) : <span aria-hidden className="text-[8px]">·</span>}
        </div>
        <p className="text-center text-[8px] uppercase tracking-[0.3em] text-[var(--text-muted)] mb-1.5 font-black">
          {prompt}
        </p>
        <div className="grid grid-cols-3 gap-1.5">
          {choices.map((c, i) => {
            const selected = rps === (i as RpsChoice);
            const Icon = c.icon;
            return (
              <button
                key={i}
                type="button"
                onClick={() => setRps(i as RpsChoice)}
                disabled={isBusy}
                aria-label={c.label}
                aria-pressed={selected}
                className={`
                  flex flex-col items-center justify-center gap-0.5
                  border-2 border-black h-[64px] min-w-0 transition-all
                  font-black uppercase tracking-wider
                  disabled:opacity-40 disabled:cursor-not-allowed
                  ${selected ? "shadow-[inset_0_2px_0_0_rgba(255,255,255,0.3),inset_0_-3px_0_0_rgba(0,0,0,0.3)]" : "shadow-[2px_2px_0_0_#000] hover:shadow-[3px_3px_0_0_#000] hover:-translate-y-px"}
                `}
                style={{
                  background: selected ? accent : "linear-gradient(180deg, #2a2a2a 0%, #161616 100%)",
                  color: selected ? "#000" : "var(--text-primary)",
                }}
              >
                <span
                  aria-hidden
                  className="w-7 h-7 flex items-center justify-center"
                  style={{ color: selected ? "#000" : accent }}
                >
                  <Icon />
                </span>
                <span className="text-[8px] tracking-[0.18em] leading-none">{c.label}</span>
                {c.sub && (
                  <span className="text-[6px] tracking-widest leading-none opacity-60">{c.sub}</span>
                )}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => invoke(action, rps)}
          disabled={disabled}
          aria-label={`${verb} with ${choices[rps].label}`}
          className="gs-btn mt-2 w-full h-[44px] text-[11px]"
          style={{ background: disabled ? "#1a1a1a" : accent, color: disabled ? "var(--text-muted)" : "#000", borderColor: "#000" }}
        >
          {isSigning
            ? "SIGN IN WALLET"
            : isWaiting
              ? `${verb.toUpperCase()}…`
              : isRefreshing
                ? "READING THE CHAIN…"
                : !cock
                  ? "NO FIGHTER"
                  : !isOwner
                    ? "NOT OWNER"
                    : !ready
                      ? "DONE TODAY"
                      : `${verb.toUpperCase()} • ${choices[rps].label}`}
        </button>
       </div>
      </div>

      <style jsx>{`
        @keyframes pop {
          0%   { opacity: 0; transform: translate(-50%, 10px) scale(0.5); }
          25%  { opacity: 1; transform: translate(-50%, 0)   scale(1.1); }
          70%  { opacity: 1; transform: translate(-50%, -8px) scale(1); }
          100% { opacity: 0; transform: translate(-50%, -32px) scale(0.95); }
        }
        .animate-pop { animation: pop 3.5s ease-out forwards; }
        /* Mobile: care dock anchors to the bottom of the scene canvas
           (ActionBar is OUTSIDE the canvas in the stacked column layout).
           Cock sits above the dock with 25% bottom inset. */
        .gs-care-dock      { bottom: 0; }
        .gs-care-cock-floor { bottom: 32%; }
        /* Desktop: the ActionBar floats at viewport bottom: 20px + ~130px
           tall, and the care dock sits ABOVE the ActionBar. The cock then
           sits ABOVE the care dock. Numbers picked so feet, prompt, dock,
           and ActionBar stack vertically without overlap on ≥768px. */
        @media (min-width: 768px) {
          .gs-care-dock      { bottom: 160px; }
          .gs-care-cock-floor { bottom: 350px; }
        }
        @media (min-width: 1280px) {
          .gs-care-dock      { bottom: 180px; }
          .gs-care-cock-floor { bottom: 380px; }
        }
      `}</style>
    </div>
  );
}
