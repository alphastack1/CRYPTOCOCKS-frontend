/**
 * Kitchen backdrop - warm tiled wall + counter + minimal props. The
 * cock stands centred on the floor, so props live in the upper corners
 * (counter ledge) and never compete for the central canvas area.
 *
 * Same construction rules: 96x96 viewBox, palette-restricted. Horizon
 * at y=48 like BackdropCoop so the cock lands on the floor at every
 * aspect ratio.
 */
export function BackdropKitchen({ className = "" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 96 96"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      style={{ imageRendering: "pixelated", width: "100%", height: "100%", display: "block" }}
      shapeRendering="crispEdges"
    >
      {/* Rust-tiled wall - upper half, y=0..40 */}
      <rect x="0" y="0" width="96" height="40" fill="#cf6a3a" />
      {/* Tile grout - horizontal rows */}
      <line x1="0" y1="10" x2="96" y2="10" stroke="#7a3a18" strokeWidth="1" />
      <line x1="0" y1="20" x2="96" y2="20" stroke="#7a3a18" strokeWidth="1" />
      <line x1="0" y1="30" x2="96" y2="30" stroke="#7a3a18" strokeWidth="1" />
      {/* Tile grout - staggered vertical seams for a brick pattern */}
      <line x1="16" y1="0"  x2="16" y2="10" stroke="#7a3a18" strokeWidth="1" />
      <line x1="32" y1="0"  x2="32" y2="10" stroke="#7a3a18" strokeWidth="1" />
      <line x1="48" y1="0"  x2="48" y2="10" stroke="#7a3a18" strokeWidth="1" />
      <line x1="64" y1="0"  x2="64" y2="10" stroke="#7a3a18" strokeWidth="1" />
      <line x1="80" y1="0"  x2="80" y2="10" stroke="#7a3a18" strokeWidth="1" />
      <line x1="8"  y1="10" x2="8"  y2="20" stroke="#7a3a18" strokeWidth="1" />
      <line x1="24" y1="10" x2="24" y2="20" stroke="#7a3a18" strokeWidth="1" />
      <line x1="40" y1="10" x2="40" y2="20" stroke="#7a3a18" strokeWidth="1" />
      <line x1="56" y1="10" x2="56" y2="20" stroke="#7a3a18" strokeWidth="1" />
      <line x1="72" y1="10" x2="72" y2="20" stroke="#7a3a18" strokeWidth="1" />
      <line x1="88" y1="10" x2="88" y2="20" stroke="#7a3a18" strokeWidth="1" />
      <line x1="16" y1="20" x2="16" y2="30" stroke="#7a3a18" strokeWidth="1" />
      <line x1="32" y1="20" x2="32" y2="30" stroke="#7a3a18" strokeWidth="1" />
      <line x1="48" y1="20" x2="48" y2="30" stroke="#7a3a18" strokeWidth="1" />
      <line x1="64" y1="20" x2="64" y2="30" stroke="#7a3a18" strokeWidth="1" />
      <line x1="80" y1="20" x2="80" y2="30" stroke="#7a3a18" strokeWidth="1" />
      <line x1="8"  y1="30" x2="8"  y2="40" stroke="#7a3a18" strokeWidth="1" />
      <line x1="24" y1="30" x2="24" y2="40" stroke="#7a3a18" strokeWidth="1" />
      <line x1="40" y1="30" x2="40" y2="40" stroke="#7a3a18" strokeWidth="1" />
      <line x1="56" y1="30" x2="56" y2="40" stroke="#7a3a18" strokeWidth="1" />
      <line x1="72" y1="30" x2="72" y2="40" stroke="#7a3a18" strokeWidth="1" />

      {/* Hanging pan - top corner, well away from where the cock stands */}
      <rect x="74" y="4" width="14" height="10" fill="#1a0a04" />
      <rect x="76" y="6" width="10" height="6"  fill="#444" />
      <rect x="86" y="7" width="3"  height="2"  fill="#1a0a04" />

      {/* Counter ledge - y=40..48 */}
      <rect x="0" y="40" width="96" height="6" fill="#5a3618" />
      <rect x="0" y="40" width="96" height="1" fill="#7a4a28" />
      <rect x="0" y="46" width="96" height="2" fill="#2a160c" />

      {/* Small props ON the counter - corn cob far left, feed sack far
          right, leaving the central x range clear for the cock body. */}
      {/* Corn cob (left) */}
      <rect x="6"  y="32" width="3" height="8" fill="#ffd700" />
      <rect x="9"  y="32" width="3" height="8" fill="#ffcc00" />
      <rect x="7"  y="34" width="1" height="1" fill="#7a4a18" />
      <rect x="7"  y="36" width="1" height="1" fill="#7a4a18" />
      <rect x="10" y="34" width="1" height="1" fill="#7a4a18" />
      <rect x="10" y="36" width="1" height="1" fill="#7a4a18" />
      {/* Husk leaf */}
      <rect x="12" y="30" width="2" height="4" fill="#1a6b3c" />

      {/* Feed sack (right) */}
      <rect x="80" y="32" width="12" height="8" fill="#d2691e" />
      <rect x="82" y="34" width="8"  height="4" fill="#a04a18" />
      <rect x="84" y="35" width="4"  height="2" fill="#ffd700" />

      {/* Floor - y=48..96, warm planks with subtle seams */}
      <rect x="0" y="48" width="96" height="48" fill="#7a4a28" />
      <line x1="0" y1="58" x2="96" y2="58" stroke="#5a3618" strokeWidth="1" />
      <line x1="0" y1="70" x2="96" y2="70" stroke="#5a3618" strokeWidth="1" />
      <line x1="0" y1="82" x2="96" y2="82" stroke="#5a3618" strokeWidth="1" />
      <line x1="0" y1="92" x2="96" y2="92" stroke="#5a3618" strokeWidth="1" />

      {/* A couple of crumbs on the FAR edges of the floor so nothing
          ever lands under the cock. */}
      <rect x="12" y="78" width="2" height="1" fill="#ffd700" />
      <rect x="86" y="74" width="2" height="1" fill="#ffcc00" />
    </svg>
  );
}
