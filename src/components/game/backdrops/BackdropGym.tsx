/**
 * Gym backdrop - brick wall + rubber mat floor. Props (champion belt
 * poster, dumbbell rack) live in the upper corners so the cock has
 * clean central space. Horizon at y=48.
 */
export function BackdropGym({ className = "" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 96 96"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      style={{ imageRendering: "pixelated", width: "100%", height: "100%", display: "block" }}
      shapeRendering="crispEdges"
    >
      {/* Brick wall - upper half, y=0..46 */}
      <rect x="0" y="0" width="96" height="46" fill="#7a2818" />
      {/* Brick rows */}
      <line x1="0" y1="8"  x2="96" y2="8"  stroke="#3a0808" strokeWidth="1" />
      <line x1="0" y1="16" x2="96" y2="16" stroke="#3a0808" strokeWidth="1" />
      <line x1="0" y1="24" x2="96" y2="24" stroke="#3a0808" strokeWidth="1" />
      <line x1="0" y1="32" x2="96" y2="32" stroke="#3a0808" strokeWidth="1" />
      <line x1="0" y1="40" x2="96" y2="40" stroke="#3a0808" strokeWidth="1" />
      {/* Staggered vertical seams - long/offset/long pattern */}
      <line x1="16" y1="0"  x2="16" y2="8"  stroke="#3a0808" strokeWidth="1" />
      <line x1="32" y1="0"  x2="32" y2="8"  stroke="#3a0808" strokeWidth="1" />
      <line x1="48" y1="0"  x2="48" y2="8"  stroke="#3a0808" strokeWidth="1" />
      <line x1="64" y1="0"  x2="64" y2="8"  stroke="#3a0808" strokeWidth="1" />
      <line x1="80" y1="0"  x2="80" y2="8"  stroke="#3a0808" strokeWidth="1" />
      <line x1="8"  y1="8"  x2="8"  y2="16" stroke="#3a0808" strokeWidth="1" />
      <line x1="24" y1="8"  x2="24" y2="16" stroke="#3a0808" strokeWidth="1" />
      <line x1="40" y1="8"  x2="40" y2="16" stroke="#3a0808" strokeWidth="1" />
      <line x1="56" y1="8"  x2="56" y2="16" stroke="#3a0808" strokeWidth="1" />
      <line x1="72" y1="8"  x2="72" y2="16" stroke="#3a0808" strokeWidth="1" />
      <line x1="88" y1="8"  x2="88" y2="16" stroke="#3a0808" strokeWidth="1" />
      <line x1="16" y1="16" x2="16" y2="24" stroke="#3a0808" strokeWidth="1" />
      <line x1="32" y1="16" x2="32" y2="24" stroke="#3a0808" strokeWidth="1" />
      <line x1="48" y1="16" x2="48" y2="24" stroke="#3a0808" strokeWidth="1" />
      <line x1="64" y1="16" x2="64" y2="24" stroke="#3a0808" strokeWidth="1" />
      <line x1="80" y1="16" x2="80" y2="24" stroke="#3a0808" strokeWidth="1" />
      <line x1="8"  y1="24" x2="8"  y2="32" stroke="#3a0808" strokeWidth="1" />
      <line x1="24" y1="24" x2="24" y2="32" stroke="#3a0808" strokeWidth="1" />
      <line x1="40" y1="24" x2="40" y2="32" stroke="#3a0808" strokeWidth="1" />
      <line x1="56" y1="24" x2="56" y2="32" stroke="#3a0808" strokeWidth="1" />
      <line x1="72" y1="24" x2="72" y2="32" stroke="#3a0808" strokeWidth="1" />
      <line x1="88" y1="24" x2="88" y2="32" stroke="#3a0808" strokeWidth="1" />
      <line x1="16" y1="32" x2="16" y2="40" stroke="#3a0808" strokeWidth="1" />
      <line x1="32" y1="32" x2="32" y2="40" stroke="#3a0808" strokeWidth="1" />
      <line x1="48" y1="32" x2="48" y2="40" stroke="#3a0808" strokeWidth="1" />
      <line x1="64" y1="32" x2="64" y2="40" stroke="#3a0808" strokeWidth="1" />
      <line x1="80" y1="32" x2="80" y2="40" stroke="#3a0808" strokeWidth="1" />

      {/* Champion belt poster - top-left corner */}
      <rect x="4" y="6"  width="20" height="18" fill="#1a1a1a" />
      <rect x="6" y="8"  width="16" height="14" fill="#ffd700" />
      <rect x="8" y="10" width="12" height="2"  fill="#1a1a1a" />
      <rect x="8" y="18" width="12" height="2"  fill="#1a1a1a" />
      <rect x="11" y="12" width="6" height="2" fill="#cc3333" />
      <rect x="11" y="15" width="6" height="2" fill="#cc3333" />

      {/* Dumbbell rack - top-right corner */}
      <rect x="68" y="10" width="22" height="2" fill="#1a1a1a" />
      <rect x="68" y="20" width="22" height="2" fill="#1a1a1a" />
      <rect x="72" y="6"  width="3" height="6" fill="#444" />
      <rect x="84" y="6"  width="3" height="6" fill="#444" />
      <rect x="74" y="8"  width="11" height="2" fill="#666" />
      <rect x="73" y="16" width="3" height="6" fill="#444" />
      <rect x="84" y="16" width="3" height="6" fill="#444" />
      <rect x="75" y="18" width="10" height="2" fill="#666" />

      {/* Wall-floor trim */}
      <rect x="0" y="46" width="96" height="2" fill="#1a0808" />

      {/* Floor - black rubber mat, y=48..96 */}
      <rect x="0" y="48" width="96" height="48" fill="#1a1a1a" />
      <line x1="0" y1="58" x2="96" y2="58" stroke="#2a2a2a" strokeWidth="1" />
      <line x1="0" y1="72" x2="96" y2="72" stroke="#2a2a2a" strokeWidth="1" />
      <line x1="0" y1="86" x2="96" y2="86" stroke="#2a2a2a" strokeWidth="1" />
      {/* Centre red lane stripe - subtle */}
      <rect x="44" y="48" width="8"  height="48" fill="#cc3333" opacity="0.12" />
      <rect x="44" y="48" width="1"  height="48" fill="#cc3333" opacity="0.4" />
      <rect x="51" y="48" width="1"  height="48" fill="#cc3333" opacity="0.4" />
      {/* Sweat drops - far edges only */}
      <rect x="14" y="82" width="2" height="2" fill="#5dbfff" opacity="0.5" />
      <rect x="86" y="76" width="2" height="2" fill="#5dbfff" opacity="0.5" />
    </svg>
  );
}
