"use client";

import { ALIGNMENT_CODES, ALIGNMENT_COLORS, ALIGNMENT_LABELS } from "@/config/contracts";
import { useAlignment } from "@/hooks/useAlignment";

/**
 * SNES-style D&D 9-alignment badge.
 *
 * Renders either from a known `packed` value, or fetches by `tokenId`.
 * Showcases the cock's ERC-8004 personality identity - the hackathon-defining
 * trait. Color signals: blue=Lawful, jade=Neutral-axis, magenta=Chaotic;
 * gold=Good text, white=Neutral, red=Evil.
 *
 * @example
 *   <AlignmentBadge tokenId={1n} />               // fetch on its own
 *   <AlignmentBadge packed={5} size="xs" />        // pre-fetched batch use
 */
export function AlignmentBadge(props: {
  tokenId?: bigint;
  packed?: number | null;
  /** xs (8px text, used in dense lists), sm (default, 10px), md (12px for hero) */
  size?: "xs" | "sm" | "md";
  className?: string;
  /** Hide the "ALIGN" label prefix (saves space in tight rows). */
  noLabel?: boolean;
}) {
  const { tokenId, packed: explicitPacked, size = "sm", className = "", noLabel = false } = props;
  const shouldFetch = tokenId !== undefined && explicitPacked === undefined;
  const { alignment: fetched } = useAlignment(shouldFetch ? tokenId : undefined);
  const packed = explicitPacked ?? fetched;

  // While loading or for unknown tokens, render a neutral placeholder so the
  // surface doesn't jump on hydration.
  if (packed === null || packed === undefined || packed < 0 || packed > 8) {
    return (
      <span
        className={`inline-flex items-center gap-1 border-2 border-black px-1.5 py-0.5 bg-[#222] text-[var(--text-muted)] shadow-[2px_2px_0_0_#000] ${sizeText(size)} ${className}`}
        title="Alignment unknown"
      >
        {!noLabel && <span className="opacity-60 font-black">ALIGN</span>}
        <span className="font-black tracking-wider">??</span>
      </span>
    );
  }

  const code = ALIGNMENT_CODES[packed];
  const label = ALIGNMENT_LABELS[packed];
  const palette = ALIGNMENT_COLORS[packed];

  return (
    <span
      className={`inline-flex items-center gap-1 border-2 border-black px-1.5 py-0.5 shadow-[2px_2px_0_0_#000] ${sizeText(size)} ${className}`}
      style={{ backgroundColor: palette.bg, color: palette.fg }}
      title={`${label} (D&D 9-alignment, ERC-8004 personality trait)`}
      aria-label={`Alignment: ${label}`}
    >
      {!noLabel && <span className="opacity-80 font-black">ALIGN</span>}
      <span className="font-black tracking-wider">{code}</span>
    </span>
  );
}

function sizeText(size: "xs" | "sm" | "md"): string {
  if (size === "xs") return "text-[8px]";
  if (size === "md") return "text-[12px]";
  return "text-[10px]";
}
