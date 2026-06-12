/**
 * Pixel-art SVG icons for the care mini-games. Each set has 3 icons
 * matching the RPS slot order so SceneFeed/Groom/Train can map their
 * themed choices to RPS 0/1/2 for the contract.
 *
 * All icons use `currentColor` so the SceneCare picker can tint them
 * with the active stat color when selected.
 */

// ── FEED - what to peck at ─────────────────────────────────────────────
export const FeedCornIcon = () => (
  // Yellow corn cob with kernels
  <svg width="100%" height="100%" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
    <rect x="6" y="2"  width="4" height="2" fill="currentColor" />
    <rect x="4" y="4"  width="8" height="9" fill="currentColor" />
    <rect x="6" y="13" width="4" height="1" fill="currentColor" />
    {/* Kernel dots */}
    <rect x="5" y="5"  width="1" height="1" fill="#000" opacity="0.4" />
    <rect x="9" y="5"  width="1" height="1" fill="#000" opacity="0.4" />
    <rect x="7" y="7"  width="1" height="1" fill="#000" opacity="0.4" />
    <rect x="5" y="9"  width="1" height="1" fill="#000" opacity="0.4" />
    <rect x="10" y="9" width="1" height="1" fill="#000" opacity="0.4" />
    <rect x="7" y="11" width="1" height="1" fill="#000" opacity="0.4" />
    {/* Husk leaf */}
    <rect x="10" y="2" width="2" height="4" fill="currentColor" opacity="0.55" />
  </svg>
);
export const FeedWormIcon = () => (
  // Pink wiggly worm
  <svg width="100%" height="100%" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
    <rect x="2" y="7"  width="2" height="2" fill="currentColor" />
    <rect x="4" y="5"  width="2" height="2" fill="currentColor" />
    <rect x="6" y="3"  width="2" height="2" fill="currentColor" />
    <rect x="6" y="5"  width="2" height="2" fill="currentColor" />
    <rect x="8" y="5"  width="2" height="2" fill="currentColor" />
    <rect x="8" y="7"  width="2" height="2" fill="currentColor" />
    <rect x="10" y="7" width="2" height="2" fill="currentColor" />
    <rect x="10" y="9" width="2" height="2" fill="currentColor" />
    <rect x="12" y="9" width="2" height="2" fill="currentColor" />
    {/* Worm eye */}
    <rect x="6" y="3"  width="1" height="1" fill="#000" />
  </svg>
);
export const FeedSeedIcon = () => (
  // Cluster of seeds (3 dots)
  <svg width="100%" height="100%" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
    <rect x="5" y="6"  width="2" height="3" fill="currentColor" />
    <rect x="4" y="7"  width="1" height="2" fill="currentColor" />
    <rect x="7" y="7"  width="1" height="2" fill="currentColor" />

    <rect x="9" y="4"  width="2" height="3" fill="currentColor" />
    <rect x="8" y="5"  width="1" height="2" fill="currentColor" />
    <rect x="11" y="5" width="1" height="2" fill="currentColor" />

    <rect x="8" y="10" width="2" height="3" fill="currentColor" />
    <rect x="7" y="11" width="1" height="2" fill="currentColor" />
    <rect x="10" y="11" width="1" height="2" fill="currentColor" />
  </svg>
);

// ── GROOM - what to use ────────────────────────────────────────────────
export const GroomBrushIcon = () => (
  // Bristle brush
  <svg width="100%" height="100%" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
    {/* Handle */}
    <rect x="3" y="11" width="10" height="2" fill="currentColor" opacity="0.7" />
    {/* Brush body */}
    <rect x="3" y="6"  width="10" height="5" fill="currentColor" />
    {/* Bristles */}
    <rect x="3" y="2"  width="1" height="4" fill="currentColor" />
    <rect x="5" y="3"  width="1" height="3" fill="currentColor" />
    <rect x="7" y="2"  width="1" height="4" fill="currentColor" />
    <rect x="9" y="3"  width="1" height="3" fill="currentColor" />
    <rect x="11" y="2" width="1" height="4" fill="currentColor" />
    <rect x="13" y="3" width="0" height="0" fill="currentColor" />
  </svg>
);
export const GroomSoapIcon = () => (
  // Soap bar with bubble
  <svg width="100%" height="100%" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
    {/* Bar */}
    <rect x="3" y="7"  width="10" height="5" fill="currentColor" />
    <rect x="3" y="7"  width="10" height="1" fill="#fff" opacity="0.5" />
    {/* Bubble floating up */}
    <rect x="6" y="3"  width="3" height="3" fill="currentColor" opacity="0.55" />
    <rect x="6" y="3"  width="1" height="1" fill="#fff" opacity="0.7" />
    <rect x="10" y="2" width="2" height="2" fill="currentColor" opacity="0.4" />
  </svg>
);
export const GroomTowelIcon = () => (
  // Folded towel
  <svg width="100%" height="100%" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
    <rect x="2" y="4"  width="12" height="9" fill="currentColor" />
    {/* Stripes */}
    <rect x="2" y="6"  width="12" height="1" fill="#000" opacity="0.3" />
    <rect x="2" y="9"  width="12" height="1" fill="#000" opacity="0.3" />
    <rect x="2" y="12" width="12" height="1" fill="#000" opacity="0.3" />
    {/* Fold corner */}
    <rect x="12" y="4" width="2" height="2" fill="#fff" opacity="0.35" />
  </svg>
);

// ── TRAIN - what to do ─────────────────────────────────────────────────
export const TrainBagIcon = () => (
  // Punching bag hanging from a bar
  <svg width="100%" height="100%" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
    {/* Top bar */}
    <rect x="2" y="2"  width="12" height="1" fill="currentColor" opacity="0.6" />
    {/* Chain */}
    <rect x="7" y="3"  width="2" height="2" fill="currentColor" opacity="0.5" />
    {/* Bag */}
    <rect x="5" y="5"  width="6" height="9" fill="currentColor" />
    <rect x="6" y="5"  width="4" height="1" fill="#fff" opacity="0.4" />
    <rect x="5" y="13" width="6" height="1" fill="#000" opacity="0.4" />
    {/* Strap top */}
    <rect x="6" y="4"  width="4" height="1" fill="currentColor" opacity="0.8" />
  </svg>
);
export const TrainSprintIcon = () => (
  // Running / sprint - chevron arrows
  <svg width="100%" height="100%" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
    <rect x="2" y="4"  width="2" height="2" fill="currentColor" />
    <rect x="4" y="6"  width="2" height="2" fill="currentColor" />
    <rect x="6" y="8"  width="2" height="2" fill="currentColor" />
    <rect x="4" y="10" width="2" height="2" fill="currentColor" />
    <rect x="2" y="12" width="2" height="2" fill="currentColor" />

    <rect x="7" y="4"  width="2" height="2" fill="currentColor" />
    <rect x="9" y="6"  width="2" height="2" fill="currentColor" />
    <rect x="11" y="8" width="2" height="2" fill="currentColor" />
    <rect x="9" y="10" width="2" height="2" fill="currentColor" />
    <rect x="7" y="12" width="2" height="2" fill="currentColor" />
  </svg>
);
export const TrainSparIcon = () => (
  // Boxing gloves crossed
  <svg width="100%" height="100%" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
    {/* Left glove */}
    <rect x="2" y="5"  width="5" height="6" fill="currentColor" />
    <rect x="2" y="5"  width="5" height="1" fill="#fff" opacity="0.35" />
    <rect x="3" y="11" width="3" height="2" fill="currentColor" opacity="0.7" />
    {/* Right glove */}
    <rect x="9" y="5"  width="5" height="6" fill="currentColor" />
    <rect x="9" y="5"  width="5" height="1" fill="#fff" opacity="0.35" />
    <rect x="10" y="11" width="3" height="2" fill="currentColor" opacity="0.7" />
  </svg>
);
