"use client";

/**
 * Renders a cock sprite at a given pose with animation hooks.
 *
 * Two animation strategies live here:
 *
 *   1. CSS-driven idle bob - wrapper div translates Y -3px → 0 → -3px in an
 *      850ms loop. Cheapest possible animation; works on every device.
 *
 *   2. JS-driven pose swap - for walk (and other multi-frame poses) we hold
 *      an interval that flips `effectivePose` between two named keyframes.
 *      Each frame triggers a fresh renderCockSVG() call, which is cheap
 *      because the pipeline is pure compute (no chain reads).
 *
 * Blink is layered on idle: every ~4s for 100ms we swap idle → blink. When
 * the parent flips `mode` away from "idle" we reset `blinking` so the sprite
 * doesn't get stuck with a closed eye mid-transition.
 *
 * Burn is a 5-frame one-shot driven by the parent component (we render
 * whatever pose it tells us via `overridePose`).
 */
import { memo, useEffect, useMemo, useState } from "react";
import { renderCockSVG, type Pose } from "@/sprites/render";

export type SpriteMode =
  | "idle"     // base render with idle bob + occasional blink
  | "walk"     // alternates walk-a / walk-b every 300ms
  | "peck"     // one-shot, returns to idle after
  | "sleep"    // sleep pose, no bob
  | "win"      // win pose, no bob
  | "burn";    // managed externally by parent passing overridePose=burn-1..burn-5

interface CockSpriteProps {
  seed: string;
  tokenId: bigint | number | string;
  /** Fixed pixel size. Mutually exclusive with `fill`. */
  size?: number;
  /** When true, sprite fills its parent container (parent must have width/height
   *  set via CSS). Use this when the scene controls sizing via the wrapper. */
  fill?: boolean;
  mode?: SpriteMode;
  /** When mode='burn', explicit pose override (the parent ticks burn-1..burn-5). */
  overridePose?: Pose;
  /** Add a small drop-shadow under the cock (looks more "grounded" in a scene). */
  shadow?: boolean;
  /** Optional className for the outer wrapper. */
  className?: string;
}

function CockSpriteInner({
  seed,
  tokenId,
  size = 240,
  fill = false,
  mode = "idle",
  overridePose,
  shadow = true,
  className = "",
}: CockSpriteProps) {
  // For walk mode: tick between walk-a and walk-b every 300ms.
  const [walkPhase, setWalkPhase] = useState<"a" | "b">("a");
  // For blink: occasional brief eye-close while in idle.
  const [blinking, setBlinking] = useState(false);

  useEffect(() => {
    if (mode !== "walk") return;
    const t = setInterval(() => setWalkPhase((p) => (p === "a" ? "b" : "a")), 300);
    return () => clearInterval(t);
  }, [mode]);

  useEffect(() => {
    // Reset blink state whenever we leave idle so we don't render an
    // eye-closed frame for non-idle modes.
    if (mode !== "idle") {
      setBlinking(false);
      return;
    }
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const scheduleNextBlink = () => {
      const delay = 2500 + Math.random() * 3500; // 2.5s–6s
      const t = setTimeout(() => {
        if (cancelled) return;
        setBlinking(true);
        const close = setTimeout(() => {
          if (cancelled) return;
          setBlinking(false);
          scheduleNextBlink();
        }, 120);
        timers.push(close);
      }, delay);
      timers.push(t);
    };
    scheduleNextBlink();
    return () => {
      cancelled = true;
      timers.forEach((t) => clearTimeout(t));
    };
  }, [mode]);

  const pose: Pose = useMemo(() => {
    // overridePose wins outright - parent is driving burn frames or a one-shot.
    if (overridePose) return overridePose;
    if (mode === "walk") return walkPhase === "a" ? "walk-a" : "walk-b";
    if (mode === "peck") return "peck";
    if (mode === "sleep") return "sleep";
    if (mode === "win") return "win";
    // Burn mode without an overridePose is a parent bug - render burn-1 as a
    // visible signal so it's caught in dev rather than silently looking idle.
    if (mode === "burn") return "burn-1";
    if (blinking) return "blink";
    return "idle";
  }, [mode, walkPhase, blinking, overridePose]);

  const svg = useMemo(() => {
    if (!seed) return "";
    return renderCockSVG({ seed, tokenId, pose, pixelSize: size, fillParent: fill });
  }, [seed, tokenId, pose, size, fill]);

  // Idle CSS bob - wrapper bobs ±3px / 850ms. Memoized so the inline style
  // object identity is stable across renders (avoids extra commits when this
  // sprite is mounted in both the CockCard AND a scene at the same time).
  const wrapperStyle: React.CSSProperties = useMemo(() => ({
    display: "block",
    width: fill ? "100%" : size,
    height: fill ? "100%" : size,
    imageRendering: "pixelated",
    animation: mode === "idle" ? "wp-bob 0.85s ease-in-out infinite" : undefined,
    filter: shadow ? "drop-shadow(0 4px 0 rgba(0,0,0,0.35))" : undefined,
  }), [size, fill, mode, shadow]);

  return (
    <>
      <span
        className={className}
        style={wrapperStyle}
        dangerouslySetInnerHTML={{ __html: svg }}
        aria-hidden
      />
      {/* Animation keyframes are scoped here so consumers don't have to add globals. */}
      <style jsx>{`
        @keyframes wp-bob {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-3px); }
        }
      `}</style>
    </>
  );
}

/**
 * Memoized so the persistent CockCard sprite doesn't re-render every time
 * the scene state changes - only when its actual inputs do.
 */
export const CockSprite = memo(CockSpriteInner);
