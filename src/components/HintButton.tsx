"use client";

import { useState, useRef, useEffect, useLayoutEffect, useCallback } from "react";

interface HintButtonProps {
  /** Short hint text shown in tooltip */
  title: string;
  /** Optional longer content (title used as fallback) */
  children?: React.ReactNode;
  /** Extra class for the ? button */
  className?: string;
}

const VIEWPORT_PAD = 8; // px margin from viewport edge

/**
 * Small "?" button that shows a hint tooltip on hover/click. SNES-style.
 *
 * The tooltip uses position: fixed and is anchored to the button's
 * bounding rect each time it opens, then clamped to the viewport. This
 * means the tooltip never overflows the screen, regardless of where the
 * button lives on the page (top-right corner, bottom edge, mid-page, etc.).
 */
export function HintButton({ title, children, className = "" }: HintButtonProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number; placement: "above" | "below" } | null>(null);

  const computePosition = useCallback(() => {
    const btn = btnRef.current;
    const tip = tooltipRef.current;
    if (!btn || !tip) return;
    const br = btn.getBoundingClientRect();
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Horizontal: try centered, clamp to viewport
    let left = br.left + br.width / 2 - tw / 2;
    if (left < VIEWPORT_PAD) left = VIEWPORT_PAD;
    if (left + tw > vw - VIEWPORT_PAD) left = vw - VIEWPORT_PAD - tw;

    // Vertical: prefer above the button. Flip below if not enough room.
    let top = br.top - th - 8;
    let placement: "above" | "below" = "above";
    if (top < VIEWPORT_PAD) {
      top = br.bottom + 8;
      placement = "below";
      if (top + th > vh - VIEWPORT_PAD) {
        // Last resort: pin to the top of the viewport.
        top = Math.max(VIEWPORT_PAD, vh - VIEWPORT_PAD - th);
      }
    }
    setPos({ left, top, placement });
  }, []);

  // Re-measure once visible (after the DOM paints the tooltip with its real size).
  useLayoutEffect(() => {
    if (!open) return;
    computePosition();
  }, [open, computePosition]);

  // Click outside / scroll / resize closes or repositions.
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onScroll = () => computePosition();
    const onResize = () => computePosition();
    document.addEventListener("click", close);
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("click", close);
      window.removeEventListener("scroll", onScroll, { capture: true } as EventListenerOptions);
      window.removeEventListener("resize", onResize);
    };
  }, [open, computePosition]);

  const text = children ?? title;

  return (
    <div className={`relative inline-flex align-middle ${className}`} ref={wrapperRef}>
      <button
        ref={btnRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        className="w-5 h-5 min-w-[20px] min-h-[20px] rounded-full border-2 border-[var(--accent-gold)] bg-[var(--bg-dark)] text-[var(--accent-gold)] text-[10px] font-black flex items-center justify-center hover:bg-[var(--accent-gold)] hover:text-black transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--accent-gold)]"
        aria-label="Hint"
        aria-expanded={open}
      >
        ?
      </button>
      {open && (
        <div
          ref={tooltipRef}
          role="tooltip"
          // Initial render: invisible until computePosition runs (avoids a flicker
          // at the top-left of the viewport on first paint).
          style={{
            position: "fixed",
            left: pos?.left ?? -9999,
            top: pos?.top ?? -9999,
            visibility: pos ? "visible" : "hidden",
            maxWidth: `min(260px, calc(100vw - ${VIEWPORT_PAD * 2}px))`,
          }}
          className="z-[10000] min-w-[160px] p-3 bg-[var(--bg-panel)] border-4 border-black text-[10px] font-black uppercase tracking-wide text-[var(--text-primary)] shadow-lg pointer-events-none"
        >
          {text}
        </div>
      )}
    </div>
  );
}
