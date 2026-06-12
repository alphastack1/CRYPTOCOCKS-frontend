/**
 * Coop scene backdrop - the cock's home. 96x96 viewBox so it scales
 * pixel-perfect to any container size, preserveAspectRatio="slice"
 * crops the wider dimension to fill.
 *
 * Design note: the wall-floor horizon sits at viewBox y=48 (the
 * vertical centre) on purpose. With "slice" cropping the visible
 * window is roughly centred, so on every aspect ratio the player
 * sees ~half wall, ~half floor - never just wall or just floor.
 * The cock's CSS bottom-anchor lands it on the floor below that
 * horizon at every breakpoint.
 *
 * Restraint goal: this art SETS the room, it doesn't compete. A
 * single window high-right, a water dish low-left, a couple of
 * hay scatters. Empty space is the point - the cock fills it.
 */
export function BackdropCoop({ className = "" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 96 96"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      style={{ imageRendering: "pixelated", width: "100%", height: "100%", display: "block" }}
      shapeRendering="crispEdges"
    >
      {/* Wood-plank wall - upper half, y=0..48 */}
      <rect x="0" y="0" width="96" height="48" fill="#3a2418" />
      {/* Vertical plank seams */}
      <line x1="12" y1="0" x2="12" y2="48" stroke="#2a160c" strokeWidth="1" />
      <line x1="24" y1="0" x2="24" y2="48" stroke="#2a160c" strokeWidth="1" />
      <line x1="36" y1="0" x2="36" y2="48" stroke="#2a160c" strokeWidth="1" />
      <line x1="48" y1="0" x2="48" y2="48" stroke="#2a160c" strokeWidth="1" />
      <line x1="60" y1="0" x2="60" y2="48" stroke="#2a160c" strokeWidth="1" />
      <line x1="72" y1="0" x2="72" y2="48" stroke="#2a160c" strokeWidth="1" />
      <line x1="84" y1="0" x2="84" y2="48" stroke="#2a160c" strokeWidth="1" />

      {/* Window - single, centred-right, sized so it's fully visible on
          mobile (where horizontal crop is wider) and centred-ish on
          desktop. Daylight blue with a soft cloud shape. */}
      <rect x="62" y="14" width="24" height="20" fill="#2a160c" />
      <rect x="64" y="16" width="20" height="16" fill="#5dbfff" />
      {/* Cloud puffs */}
      <rect x="66" y="20" width="6" height="2" fill="#ffffff" />
      <rect x="68" y="18" width="8" height="2" fill="#ffffff" />
      <rect x="66" y="22" width="10" height="2" fill="#ffffff" />
      {/* Window crossbars */}
      <line x1="74" y1="16" x2="74" y2="32" stroke="#2a160c" strokeWidth="1" />
      <line x1="64" y1="24" x2="84" y2="24" stroke="#2a160c" strokeWidth="1" />

      {/* Floor-wall trim line at the horizon */}
      <rect x="0" y="46" width="96" height="2" fill="#2a160c" />

      {/* Floor - lower half, y=48..96 */}
      <rect x="0" y="48" width="96" height="48" fill="#7a4a28" />
      {/* Horizontal floor plank seams */}
      <line x1="0" y1="58" x2="96" y2="58" stroke="#5a3618" strokeWidth="1" />
      <line x1="0" y1="68" x2="96" y2="68" stroke="#5a3618" strokeWidth="1" />
      <line x1="0" y1="78" x2="96" y2="78" stroke="#5a3618" strokeWidth="1" />
      <line x1="0" y1="88" x2="96" y2="88" stroke="#5a3618" strokeWidth="1" />

      {/* A few hay scatters on the floor - spread wide so a few are
          always visible at any crop. Tiny so they don't fight the cock. */}
      <rect x="10" y="60" width="2" height="1" fill="#ffd700" />
      <rect x="12" y="61" width="3" height="1" fill="#ffcc00" />
      <rect x="22" y="70" width="2" height="1" fill="#ffd700" />
      <rect x="24" y="71" width="3" height="1" fill="#ffcc00" />
      <rect x="68" y="74" width="2" height="1" fill="#ffd700" />
      <rect x="84" y="80" width="3" height="1" fill="#ffcc00" />
      <rect x="86" y="81" width="2" height="1" fill="#ffd700" />

      {/* Water dish low-left - same palette family, never overlaps cock */}
      <rect x="6" y="84" width="18" height="6" fill="#2a160c" />
      <rect x="7" y="85" width="16" height="4" fill="#0066b3" />
      <rect x="7" y="85" width="16" height="1" fill="#5dbfff" />
    </svg>
  );
}
