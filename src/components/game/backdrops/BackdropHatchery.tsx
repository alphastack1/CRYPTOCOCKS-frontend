/**
 * Hatchery backdrop - used in the MINT scene. Dim, machine-room aesthetic
 * with a big incubator/egg-tube in the centre. Same construction rules:
 * 96×96 viewBox, rect-based, pixel-rendered. Lower-centre clear so the
 * mint form UI can sit on top without competing with art.
 */
export function BackdropHatchery({ className = "" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 96 96"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      style={{ imageRendering: "pixelated", width: "100%", height: "100%", display: "block" }}
      shapeRendering="crispEdges"
    >
      {/* Fallback */}
      <rect width="96" height="96" fill="#0a0a0e" />

      {/* Wall - dark metal panel */}
      <rect x="0" y="0" width="96" height="56" fill="#1a1a26" />
      {/* Wall grid for some texture */}
      <line x1="0" y1="14" x2="96" y2="14" stroke="#0a0a14" strokeWidth="1" />
      <line x1="0" y1="28" x2="96" y2="28" stroke="#0a0a14" strokeWidth="1" />
      <line x1="0" y1="42" x2="96" y2="42" stroke="#0a0a14" strokeWidth="1" />
      <line x1="16" y1="0" x2="16" y2="56" stroke="#0a0a14" strokeWidth="1" />
      <line x1="32" y1="0" x2="32" y2="56" stroke="#0a0a14" strokeWidth="1" />
      <line x1="48" y1="0" x2="48" y2="56" stroke="#0a0a14" strokeWidth="1" />
      <line x1="64" y1="0" x2="64" y2="56" stroke="#0a0a14" strokeWidth="1" />
      <line x1="80" y1="0" x2="80" y2="56" stroke="#0a0a14" strokeWidth="1" />

      {/* Banner across top - "HATCHERY" feel via colored stripe */}
      <rect x="0" y="3" width="96" height="5" fill="#ffd700" />
      <rect x="0" y="3" width="96" height="1" fill="#fff5a0" />
      <rect x="0" y="7" width="96" height="1" fill="#a07a00" />
      {/* Banner stripes (chevron pattern stand-in) */}
      <rect x="6"  y="4" width="3" height="3" fill="#cc3333" />
      <rect x="18" y="4" width="3" height="3" fill="#cc3333" />
      <rect x="30" y="4" width="3" height="3" fill="#cc3333" />
      <rect x="42" y="4" width="3" height="3" fill="#cc3333" />
      <rect x="54" y="4" width="3" height="3" fill="#cc3333" />
      <rect x="66" y="4" width="3" height="3" fill="#cc3333" />
      <rect x="78" y="4" width="3" height="3" fill="#cc3333" />

      {/* Big incubator/egg-tube centre-back */}
      <rect x="36" y="12" width="24" height="40" fill="#2a3848" />
      <rect x="38" y="14" width="20" height="36" fill="#0a1422" />
      {/* Egg silhouette inside */}
      <ellipse cx="48" cy="32" rx="8" ry="11" fill="#3a2a18" />
      <ellipse cx="48" cy="32" rx="6" ry="9" fill="#5a3a20" />
      <rect x="46" y="25" width="2" height="2" fill="#a07050" />
      <rect x="48" y="28" width="2" height="2" fill="#a07050" />
      {/* Glow / lighting */}
      <rect x="36" y="12" width="24" height="2" fill="#3aa6cc" />
      <rect x="38" y="14" width="20" height="1" fill="#5dbfff" opacity="0.6" />
      <rect x="36" y="50" width="24" height="2" fill="#3aa6cc" />
      {/* Tube braces */}
      <rect x="34" y="22" width="2" height="2" fill="#555" />
      <rect x="60" y="22" width="2" height="2" fill="#555" />
      <rect x="34" y="38" width="2" height="2" fill="#555" />
      <rect x="60" y="38" width="2" height="2" fill="#555" />

      {/* Side panels with blinkenlights */}
      <rect x="6" y="20" width="20" height="20" fill="#2a2a36" />
      <rect x="8" y="22" width="16" height="16" fill="#0a0a14" />
      <rect x="10" y="24" width="3" height="2" fill="#33cc66" />
      <rect x="14" y="24" width="3" height="2" fill="#ffd700" />
      <rect x="18" y="24" width="3" height="2" fill="#cc3333" />
      <rect x="10" y="28" width="2" height="2" fill="#33cc66" />
      <rect x="13" y="28" width="2" height="2" fill="#33cc66" />
      <rect x="16" y="28" width="2" height="2" fill="#ffd700" />
      <rect x="10" y="32" width="12" height="2" fill="#33cc66" opacity="0.5" />
      <rect x="10" y="35" width="9"  height="2" fill="#ffd700" opacity="0.4" />

      <rect x="70" y="20" width="20" height="20" fill="#2a2a36" />
      <rect x="72" y="22" width="16" height="16" fill="#0a0a14" />
      <rect x="74" y="24" width="3" height="2" fill="#ffd700" />
      <rect x="78" y="24" width="3" height="2" fill="#33cc66" />
      <rect x="82" y="24" width="3" height="2" fill="#cc3333" />
      <rect x="74" y="30" width="12" height="6" fill="#3aa6cc" opacity="0.3" />
      <rect x="74" y="30" width="12" height="1" fill="#5dbfff" />

      {/* Floor - checkered tech tile */}
      <rect x="0" y="56" width="96" height="40" fill="#1a1a26" />
      <line x1="0"  y1="64" x2="96" y2="64" stroke="#0a0a14" strokeWidth="1" />
      <line x1="0"  y1="72" x2="96" y2="72" stroke="#0a0a14" strokeWidth="1" />
      <line x1="0"  y1="80" x2="96" y2="80" stroke="#0a0a14" strokeWidth="1" />
      <line x1="0"  y1="88" x2="96" y2="88" stroke="#0a0a14" strokeWidth="1" />
      <line x1="12" y1="56" x2="12" y2="96" stroke="#0a0a14" strokeWidth="1" />
      <line x1="24" y1="56" x2="24" y2="96" stroke="#0a0a14" strokeWidth="1" />
      <line x1="36" y1="56" x2="36" y2="96" stroke="#0a0a14" strokeWidth="1" />
      <line x1="48" y1="56" x2="48" y2="96" stroke="#0a0a14" strokeWidth="1" />
      <line x1="60" y1="56" x2="60" y2="96" stroke="#0a0a14" strokeWidth="1" />
      <line x1="72" y1="56" x2="72" y2="96" stroke="#0a0a14" strokeWidth="1" />
      <line x1="84" y1="56" x2="84" y2="96" stroke="#0a0a14" strokeWidth="1" />
      {/* Floor stripe (caution paint) */}
      <rect x="0" y="56" width="96" height="2" fill="#ffd700" opacity="0.4" />
    </svg>
  );
}
