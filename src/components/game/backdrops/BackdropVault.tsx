/**
 * Vault backdrop - a quiet gallery hall. The carousel cock stands on a
 * central display plinth so it reads as "the fighter on show". No
 * floating trophies, no busy locker grid - just a thin wall texture,
 * a horizontal trim line at the floor, and the plinth.
 *
 * Same construction rules: 96x96 viewBox, palette-restricted.
 */
export function BackdropVault({ className = "" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 96 96"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      style={{ imageRendering: "pixelated", width: "100%", height: "100%", display: "block" }}
      shapeRendering="crispEdges"
    >
      {/* Deep plum base - rich but muted */}
      <rect width="96" height="96" fill="#1a0f24" />

      {/* Upper wall band */}
      <rect x="0" y="0" width="96" height="62" fill="#241432" />

      {/* Very subtle vertical pinstripes for wall texture - low contrast */}
      <rect x="12" y="0" width="1" height="62" fill="#1a0f24" opacity="0.7" />
      <rect x="24" y="0" width="1" height="62" fill="#1a0f24" opacity="0.7" />
      <rect x="36" y="0" width="1" height="62" fill="#1a0f24" opacity="0.7" />
      <rect x="48" y="0" width="1" height="62" fill="#1a0f24" opacity="0.7" />
      <rect x="60" y="0" width="1" height="62" fill="#1a0f24" opacity="0.7" />
      <rect x="72" y="0" width="1" height="62" fill="#1a0f24" opacity="0.7" />
      <rect x="84" y="0" width="1" height="62" fill="#1a0f24" opacity="0.7" />

      {/* Picture rail - thin gold line near the top, hints at "gallery" */}
      <rect x="0" y="14" width="96" height="1" fill="#5a3a18" opacity="0.55" />

      {/* Wall trim above floor - thicker line, sets a horizon */}
      <rect x="0" y="60" width="96" height="2" fill="#3a1f50" />
      <rect x="0" y="62" width="96" height="1" fill="#0a0410" />

      {/* Floor plane - darker, recedes */}
      <rect x="0" y="63" width="96" height="33" fill="#160a1f" />

      {/* Single display plinth - low platform centered horizontally,
          where the carousel cock visually stands. Very subtle so it
          frames the cock without becoming the subject itself. */}
      <rect x="34" y="84" width="28" height="12" fill="#2a1a3a" />
      <rect x="34" y="84" width="28" height="1"  fill="#5a3a6a" />
      <rect x="34" y="95" width="28" height="1"  fill="#0a0410" />
      {/* Faint gold spotlight cone landing on the plinth - signals
          "this is the focal point". Low opacity. */}
      <polygon points="42,63 30,96 66,96 54,63" fill="#ffd700" opacity="0.05" />
    </svg>
  );
}
