/**
 * Bath backdrop - cool teal tile wall, water trim, soft floor. Props
 * live in the upper corners so the cock has clean central space.
 * Horizon at y=48 to match the other care scenes.
 */
export function BackdropBath({ className = "" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 96 96"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      style={{ imageRendering: "pixelated", width: "100%", height: "100%", display: "block" }}
      shapeRendering="crispEdges"
    >
      {/* Tile wall - upper half, y=0..40 */}
      <rect x="0" y="0" width="96" height="40" fill="#3aa6cc" />
      {/* Horizontal grout */}
      <line x1="0" y1="8"  x2="96" y2="8"  stroke="#1a5a7a" strokeWidth="1" />
      <line x1="0" y1="16" x2="96" y2="16" stroke="#1a5a7a" strokeWidth="1" />
      <line x1="0" y1="24" x2="96" y2="24" stroke="#1a5a7a" strokeWidth="1" />
      <line x1="0" y1="32" x2="96" y2="32" stroke="#1a5a7a" strokeWidth="1" />
      {/* Vertical grout */}
      <line x1="12" y1="0" x2="12" y2="40" stroke="#1a5a7a" strokeWidth="1" />
      <line x1="24" y1="0" x2="24" y2="40" stroke="#1a5a7a" strokeWidth="1" />
      <line x1="36" y1="0" x2="36" y2="40" stroke="#1a5a7a" strokeWidth="1" />
      <line x1="48" y1="0" x2="48" y2="40" stroke="#1a5a7a" strokeWidth="1" />
      <line x1="60" y1="0" x2="60" y2="40" stroke="#1a5a7a" strokeWidth="1" />
      <line x1="72" y1="0" x2="72" y2="40" stroke="#1a5a7a" strokeWidth="1" />
      <line x1="84" y1="0" x2="84" y2="40" stroke="#1a5a7a" strokeWidth="1" />

      {/* Towel - tucked into top-right corner, well away from cock */}
      <rect x="78" y="4"  width="2"  height="2" fill="#444" />
      <rect x="70" y="6"  width="20" height="12" fill="#ff6688" />
      <rect x="70" y="6"  width="20" height="2"  fill="#ffaacc" />
      <line x1="70" y1="10" x2="90" y2="10" stroke="#cc4466" strokeWidth="1" />
      <line x1="70" y1="14" x2="90" y2="14" stroke="#cc4466" strokeWidth="1" />

      {/* Soap shelf - top-left corner */}
      <rect x="6"  y="22" width="18" height="2" fill="#1a0a04" />
      <rect x="8"  y="16" width="5"  height="6" fill="#ffe4f0" />
      <rect x="9"  y="17" width="3"  height="1" fill="#ffffff" />
      <rect x="14" y="18" width="8"  height="4" fill="#a8e6ff" />
      <rect x="15" y="19" width="6"  height="1" fill="#dffaff" />

      {/* Water-line trim (tub edge) at y=40..48 */}
      <rect x="0" y="40" width="96" height="8" fill="#1a5a7a" />
      <rect x="0" y="40" width="96" height="1" fill="#5dbfff" />
      <rect x="6" y="42" width="84" height="4" fill="#0066b3" />
      <rect x="6" y="42" width="84" height="1" fill="#5dbfff" />
      {/* Bubbles on the water surface - sparse, off-centre */}
      <rect x="12" y="40" width="2" height="2" fill="#ffffff" />
      <rect x="20" y="39" width="2" height="2" fill="#ffffff" />
      <rect x="72" y="40" width="2" height="2" fill="#ffffff" />
      <rect x="80" y="39" width="2" height="2" fill="#ffffff" />

      {/* Floor tiles - y=48..96, cool gray */}
      <rect x="0" y="48" width="96" height="48" fill="#7a8a9a" />
      <line x1="0" y1="58" x2="96" y2="58" stroke="#4a5a6a" strokeWidth="1" />
      <line x1="0" y1="68" x2="96" y2="68" stroke="#4a5a6a" strokeWidth="1" />
      <line x1="0" y1="78" x2="96" y2="78" stroke="#4a5a6a" strokeWidth="1" />
      <line x1="0" y1="88" x2="96" y2="88" stroke="#4a5a6a" strokeWidth="1" />
      <line x1="24" y1="48" x2="24" y2="96" stroke="#4a5a6a" strokeWidth="1" />
      <line x1="48" y1="48" x2="48" y2="96" stroke="#4a5a6a" strokeWidth="1" />
      <line x1="72" y1="48" x2="72" y2="96" stroke="#4a5a6a" strokeWidth="1" />

      {/* Sud puddles at the FAR edges only */}
      <rect x="8"  y="86" width="6" height="2" fill="#ffffff" opacity="0.7" />
      <rect x="82" y="88" width="8" height="2" fill="#ffffff" opacity="0.6" />
    </svg>
  );
}
