/**
 * Ranks (leaderboard) backdrop - a quiet hall of fame. The leaderboard
 * list IS the content of this scene, so the backdrop is deliberately
 * minimal: night-blue plane, two thin column shadows at the edges,
 * scattered tiny stars in the upper portion. Nothing competes for
 * attention with the list in front.
 *
 * Same construction rules: 96x96 viewBox, palette-restricted.
 */
export function BackdropRanks({ className = "" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 96 96"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      style={{ imageRendering: "pixelated", width: "100%", height: "100%", display: "block" }}
      shapeRendering="crispEdges"
    >
      {/* Deep midnight base */}
      <rect width="96" height="96" fill="#0a0d1c" />

      {/* Upper night sky band - slightly cooler */}
      <rect x="0" y="0" width="96" height="48" fill="#0d1228" />

      {/* Sparse stars - just enough twinkle */}
      <rect x="8"  y="5"  width="1" height="1" fill="#ffffff" opacity="0.7" />
      <rect x="18" y="12" width="1" height="1" fill="#ffd700" opacity="0.6" />
      <rect x="34" y="6"  width="1" height="1" fill="#ffffff" opacity="0.65" />
      <rect x="48" y="16" width="1" height="1" fill="#ffffff" opacity="0.55" />
      <rect x="62" y="8"  width="1" height="1" fill="#ffd700" opacity="0.5" />
      <rect x="76" y="14" width="1" height="1" fill="#ffffff" opacity="0.65" />
      <rect x="88" y="6"  width="1" height="1" fill="#ffffff" opacity="0.6" />
      <rect x="14" y="22" width="1" height="1" fill="#ffd700" opacity="0.45" />
      <rect x="40" y="26" width="1" height="1" fill="#ffffff" opacity="0.45" />
      <rect x="60" y="22" width="1" height="1" fill="#ffffff" opacity="0.45" />
      <rect x="82" y="26" width="1" height="1" fill="#ffd700" opacity="0.4" />

      {/* Wall trim near floor - thin gold line, hints at marbled grandeur */}
      <rect x="0" y="48" width="96" height="1" fill="#5a3a18" opacity="0.5" />

      {/* Floor plane - very dark, recedes */}
      <rect x="0" y="49" width="96" height="47" fill="#08091a" />

      {/* Thin column shadows hugging the edges - just a hint of
          architecture, not the wall-thick pillars from before. */}
      <rect x="0"  y="0" width="3" height="96" fill="#13182e" />
      <rect x="93" y="0" width="3" height="96" fill="#13182e" />
      <rect x="2"  y="0" width="1" height="96" fill="#1c2240" opacity="0.7" />
      <rect x="93" y="0" width="1" height="96" fill="#1c2240" opacity="0.7" />

      {/* A single faint gold floor spotlight - centred, sets a "stage"
          feel where the ranking list lands. */}
      <polygon points="32,49 24,96 72,96 64,49" fill="#ffd700" opacity="0.04" />
    </svg>
  );
}
