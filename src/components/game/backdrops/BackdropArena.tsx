/**
 * Arena backdrop - intentionally restrained so the challenge list is
 * the foreground hero. Dark navy "pit" plane with a soft cone of light
 * from above, a thin red trim line at the upper edge, and silhouette
 * crowd dots fading into the gloom. No bright shapes that compete
 * with the on-screen UI.
 *
 * Construction rules same as the other backdrops: 96x96 viewBox,
 * palette-restricted, rect-based, pixel-rendered.
 */
export function BackdropArena({ className = "" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 96 96"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      style={{ imageRendering: "pixelated", width: "100%", height: "100%", display: "block" }}
      shapeRendering="crispEdges"
    >
      {/* Deep night-blue base */}
      <rect width="96" height="96" fill="#0a0d18" />

      {/* Soft overhead light cone - very low opacity so it sets mood
          without overpowering anything that lands on top. */}
      <polygon points="48,0 30,96 66,96" fill="#ffd700" opacity="0.06" />
      <polygon points="48,0 38,96 58,96" fill="#ffd700" opacity="0.05" />

      {/* Far back wall - slightly lighter than base for a horizon hint */}
      <rect x="0" y="0" width="96" height="32" fill="#13172a" />

      {/* Crowd silhouettes - dim, low contrast, just enough to read as
          "there are people watching" without looking like Tetris blocks. */}
      <rect x="2"  y="26" width="3" height="4" fill="#1c2238" />
      <rect x="6"  y="27" width="2" height="3" fill="#1c2238" />
      <rect x="10" y="25" width="3" height="5" fill="#1c2238" />
      <rect x="15" y="27" width="2" height="3" fill="#1c2238" />
      <rect x="20" y="26" width="3" height="4" fill="#1c2238" />
      <rect x="26" y="27" width="2" height="3" fill="#1c2238" />
      <rect x="30" y="25" width="3" height="5" fill="#1c2238" />
      <rect x="36" y="27" width="2" height="3" fill="#1c2238" />
      <rect x="40" y="26" width="3" height="4" fill="#1c2238" />
      <rect x="46" y="27" width="2" height="3" fill="#1c2238" />
      <rect x="50" y="25" width="3" height="5" fill="#1c2238" />
      <rect x="56" y="27" width="2" height="3" fill="#1c2238" />
      <rect x="60" y="26" width="3" height="4" fill="#1c2238" />
      <rect x="66" y="27" width="2" height="3" fill="#1c2238" />
      <rect x="70" y="25" width="3" height="5" fill="#1c2238" />
      <rect x="76" y="27" width="2" height="3" fill="#1c2238" />
      <rect x="80" y="26" width="3" height="4" fill="#1c2238" />
      <rect x="86" y="27" width="2" height="3" fill="#1c2238" />
      <rect x="90" y="25" width="3" height="5" fill="#1c2238" />

      {/* Thin red trim line - the only "alert" color, sets the high-stakes
          vibe without grabbing the eye. */}
      <rect x="0" y="32" width="96" height="1" fill="#9a1a1a" opacity="0.6" />

      {/* Floor plane below the trim - subtle stripes for depth, no big
          octagon shape. Players read this as "pit floor" without it
          taking over the canvas. */}
      <rect x="0" y="33" width="96" height="63" fill="#0a0d18" />
      <rect x="0" y="40" width="96" height="1" fill="#13172a" opacity="0.7" />
      <rect x="0" y="52" width="96" height="1" fill="#13172a" opacity="0.55" />
      <rect x="0" y="66" width="96" height="1" fill="#13172a" opacity="0.45" />
      <rect x="0" y="82" width="96" height="1" fill="#13172a" opacity="0.35" />

      {/* A pair of corner cage uprights - tiny, just framing detail */}
      <rect x="0"  y="33" width="2" height="63" fill="#9a1a1a" opacity="0.4" />
      <rect x="94" y="33" width="2" height="63" fill="#9a1a1a" opacity="0.4" />
    </svg>
  );
}
