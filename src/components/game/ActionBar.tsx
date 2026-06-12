"use client";

/**
 * Bottom action surface. Split into TWO rows so care actions don't visually
 * collide with destination nav:
 *
 *   ┌─────────────────────────────────────────┐
 *   │ +ENERGY   +MOOD    +GRIT                │  care row (slim, tinted)
 *   │  FEED     GROOM    TRAIN                │  hidden in non-coop scenes
 *   ├─────────────────────────────────────────┤
 *   │  COOP    ARENA    VAULT    MENU         │  nav row (chunky, always)
 *   └─────────────────────────────────────────┘
 *
 *   Active scene's nav button is highlighted (filled, not just bordered) so
 *   the player always knows where they are. In care scenes, the matching
 *   care chip is highlighted similarly.
 */
import type { SceneId } from "@/hooks/useGameState";

export type NavId = "coop" | "arena" | "vault" | "menu";
export type CareId = "feed" | "groom" | "train";

export interface NavButton {
  id: NavId;
  label: string;
  onTap: () => void;
  /** When true this button is rendered as the active/current scene. */
  active?: boolean;
  /** Force a particular accent color - defaults pick from the id. */
  variant?: "default" | "danger" | "primary";
}

export interface CareChip {
  id: CareId;
  label: string;
  sub: string;
  /** Short scene-destination hint ("Kitchen" / "Bath" / "Gym"). */
  destination: string;
  onTap: () => void;
  active?: boolean;
  /** Stat color the chip is tinted with (matches the bar in the CockCard). */
  tint: "energy" | "mood" | "grit";
}

interface ActionBarProps {
  /** Care chips above the main row. Pass empty array to hide the care row. */
  care: CareChip[];
  /** Main nav row, always shown. 3-5 items recommended. */
  nav: NavButton[];
  /** Optional BACK button shown to the LEFT of the nav row (non-coop scenes). */
  onBack?: () => void;
  /** Used to surface ARIA context. */
  scene: SceneId;
}

const TINT_BG: Record<CareChip["tint"], { bar: string; bgActive: string }> = {
  energy: { bar: "var(--accent-gold)",        bgActive: "rgba(255,215,0,0.18)" },
  mood:   { bar: "var(--accent-blue,#3aa6ff)", bgActive: "rgba(58,166,255,0.18)" },
  grit:   { bar: "var(--accent-red)",         bgActive: "rgba(204,51,51,0.18)" },
};

/** Pixel-style scene icons matching the SNES aesthetic. Each one hints at
 *  the room you'd be entering when you tap that chip. They use currentColor
 *  so they tint with the stat color of the care chip. */
const IconFeed = () => (
  // Corn cob - slanted, with kernel dots and a leaf
  <svg width="20" height="20" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
    <rect x="6" y="2"  width="4" height="2" fill="currentColor" />
    <rect x="4" y="4"  width="6" height="2" fill="currentColor" />
    <rect x="4" y="6"  width="6" height="2" fill="currentColor" />
    <rect x="4" y="8"  width="6" height="2" fill="currentColor" />
    <rect x="4" y="10" width="6" height="2" fill="currentColor" />
    <rect x="6" y="12" width="2" height="2" fill="currentColor" />
    <rect x="5" y="4"  width="1" height="1" fill="#000" opacity="0.4" />
    <rect x="7" y="6"  width="1" height="1" fill="#000" opacity="0.4" />
    <rect x="5" y="8"  width="1" height="1" fill="#000" opacity="0.4" />
    <rect x="7" y="10" width="1" height="1" fill="#000" opacity="0.4" />
    <rect x="10" y="2" width="2" height="3" fill="currentColor" opacity="0.6" />
  </svg>
);
const IconGroom = () => (
  // Water droplet
  <svg width="20" height="20" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
    <rect x="7" y="2"  width="2" height="2" fill="currentColor" />
    <rect x="6" y="4"  width="4" height="2" fill="currentColor" />
    <rect x="5" y="6"  width="6" height="2" fill="currentColor" />
    <rect x="4" y="8"  width="8" height="4" fill="currentColor" />
    <rect x="5" y="12" width="6" height="1" fill="currentColor" />
    <rect x="6" y="13" width="4" height="1" fill="currentColor" />
    <rect x="6" y="8"  width="2" height="1" fill="#fff" opacity="0.5" />
  </svg>
);
const IconTrain = () => (
  // Dumbbell - two end-caps + a bar
  <svg width="20" height="20" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
    <rect x="1" y="5"  width="2" height="6" fill="currentColor" />
    <rect x="3" y="3"  width="2" height="10" fill="currentColor" />
    <rect x="5" y="7"  width="6" height="2" fill="currentColor" />
    <rect x="11" y="3" width="2" height="10" fill="currentColor" />
    <rect x="13" y="5" width="2" height="6" fill="currentColor" />
    <rect x="3" y="4"  width="2" height="1" fill="#fff" opacity="0.4" />
    <rect x="11" y="4" width="2" height="1" fill="#fff" opacity="0.4" />
  </svg>
);

const SCENE_ICON: Record<CareId, () => React.JSX.Element> = {
  feed:  IconFeed,
  groom: IconGroom,
  train: IconTrain,
};

export function ActionBar({ care, nav, onBack, scene }: ActionBarProps) {
  return (
    <nav
      className="border-t-2 border-black"
      aria-label={`Game navigation - current scene: ${scene}`}
      style={{
        background: "linear-gradient(180deg, #232323 0%, #131313 100%)",
        boxShadow: "inset 0 1px 0 0 rgba(255,255,255,0.04), inset 0 -1px 0 0 rgba(0,0,0,0.6)",
      }}
    >
      {care.length > 0 && (
        <div
          className="flex items-stretch border-b-2 border-black"
          role="group"
          aria-label="Care actions"
          style={{ background: "rgba(0,0,0,0.35)" }}
        >
          {care.map((c) => {
            const tint = TINT_BG[c.tint];
            const Icon = SCENE_ICON[c.id];
            return (
              <button
                key={c.id}
                type="button"
                onClick={c.onTap}
                aria-label={`${c.label} - ${c.destination} (${c.sub})`}
                aria-current={c.active ? "page" : undefined}
                className={`
                  group relative flex-1 min-w-0 h-[54px] flex items-center justify-center gap-1.5
                  border-r-2 border-black last:border-r-0 px-1.5
                  font-black uppercase tracking-wider overflow-hidden
                  transition-transform active:translate-y-px hover:bg-[rgba(255,255,255,0.04)]
                  disabled:opacity-40 disabled:cursor-not-allowed
                `}
                style={{
                  background: c.active
                    ? `linear-gradient(180deg, ${tint.bgActive}, rgba(0,0,0,0.4))`
                    : "transparent",
                  borderTop: c.active ? `3px solid ${tint.bar}` : "3px solid transparent",
                  boxShadow: c.active
                    ? `inset 0 -2px 0 0 ${tint.bar}, inset 0 0 0 1px rgba(255,255,255,0.06)`
                    : "none",
                }}
              >
                {/* Scene icon (corn/drop/dumbbell) tinted with the stat color.
                    Doubles as a visual hint that you're walking into that room. */}
                <span
                  aria-hidden
                  className="shrink-0 w-5 h-5 flex items-center justify-center"
                  style={{ color: tint.bar }}
                >
                  <Icon />
                </span>
                <span className="flex flex-col items-start leading-none min-w-0">
                  <span className="text-[6px] tracking-[0.18em] opacity-60 whitespace-nowrap">
                    {c.sub}
                  </span>
                  <span className="text-[10px] sm:text-[11px] mt-0.5 text-[var(--text-primary)] whitespace-nowrap">
                    {c.label}
                  </span>
                </span>
                {/* Right-side chevron - explicit "go to scene" signal. Only
                    visible when the chip is NOT the active scene. */}
                {!c.active && (
                  <span
                    aria-hidden
                    className="hidden sm:inline-block ml-1 text-[10px] leading-none opacity-50 group-hover:opacity-100 transition-opacity"
                    style={{ color: tint.bar }}
                  >
                    ▸
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex items-stretch" style={{ background: "linear-gradient(180deg, #1d1d1d 0%, #0a0a0a 100%)" }}>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="
              h-[64px] flex items-center justify-center px-3
              border-r-2 border-black
              text-[var(--text-primary)]
              font-black uppercase tracking-wider text-[11px]
              transition-transform active:translate-y-px
              shrink-0 hover:bg-[rgba(255,255,255,0.04)]
            "
          >
            ◀ BACK
          </button>
        )}
        {nav.map((b) => {
          // Default colors per id, overridable via variant
          const variant = b.variant ?? defaultVariant(b.id);
          const baseBg = bgForVariant(variant);
          const activeBg = activeBgForVariant(variant);
          return (
            <button
              key={b.id}
              type="button"
              onClick={b.onTap}
              aria-label={b.label}
              aria-current={b.active ? "page" : undefined}
              className={`
                relative flex-1 min-w-0 h-[64px] flex items-center justify-center
                border-r-2 border-black last:border-r-0
                font-black uppercase tracking-[0.18em] overflow-hidden
                transition-transform active:translate-y-px
                disabled:opacity-40 disabled:cursor-not-allowed
                ${b.active ? activeBg : baseBg}
              `}
            >
              <span className="text-[11px] sm:text-[13px] whitespace-nowrap drop-shadow-[1px_1px_0_rgba(0,0,0,0.6)]">
                {b.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function defaultVariant(id: NavId): NonNullable<NavButton["variant"]> {
  if (id === "arena") return "danger";
  if (id === "menu") return "primary";
  return "default";
}

/** Inactive: matte dark gradient, accent-colored label. */
function bgForVariant(v: NonNullable<NavButton["variant"]>): string {
  if (v === "primary") return "text-[var(--accent-gold)] hover:bg-[rgba(255,204,0,0.08)]";
  if (v === "danger")  return "text-[var(--accent-red)] hover:bg-[rgba(255,62,62,0.08)]";
  return "text-[var(--text-primary)] hover:bg-[rgba(255,255,255,0.04)]";
}

/** Active: full color fill + inset top highlight, like a depressed arcade key. */
function activeBgForVariant(v: NonNullable<NavButton["variant"]>): string {
  if (v === "primary")
    return "text-black bg-[var(--accent-gold)] shadow-[inset_0_2px_0_0_rgba(255,255,255,0.4),inset_0_-3px_0_0_rgba(0,0,0,0.3)]";
  if (v === "danger")
    return "text-white bg-[var(--accent-red)] shadow-[inset_0_2px_0_0_rgba(255,255,255,0.25),inset_0_-3px_0_0_rgba(0,0,0,0.35)]";
  return "text-[var(--accent-gold)] bg-[#2a2a2a] shadow-[inset_0_2px_0_0_rgba(255,204,0,0.4),inset_0_-3px_0_0_rgba(0,0,0,0.4)]";
}
