"use client";

/**
 * Default home scene: cock idling in the coop.
 *
 * Layout: backdrop fills the whole scene canvas. The cock sprite fills a
 * positioned box anchored to the bottom of the scene so the cock's feet
 * sit on the wooden floor across both mobile and the new full-viewport
 * desktop layout. The SVG itself uses preserveAspectRatio="xMidYMax meet"
 * so the cock anchors to the floor of its container regardless of how
 * the container is stretched.
 */
import { CockSprite } from "../CockSprite";
import { BackdropCoop } from "../backdrops/BackdropCoop";
import type { ActiveCockData } from "@/hooks/useActiveCock";

interface SceneCoopProps {
  cock: ActiveCockData | null;
}

export function SceneCoop({ cock }: SceneCoopProps) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* Backdrop (full-bleed) */}
      <div className="absolute inset-0">
        <BackdropCoop />
      </div>

      {/* Cock sprite. The wrapper is a square anchored to the floor.
          Size scales with viewport. CRITICAL: on desktop the ActionBar
          floats at the bottom of the viewport (~150px tall), so the
          sprite's bottom anchor is raised via .gs-cock-floor CSS to
          clear it. On mobile the ActionBar is outside the scene canvas
          (stacked column layout) so 8% from the canvas bottom is fine. */}
      {cock ? (
        <div
          className="absolute left-1/2 -translate-x-1/2 gs-cock-floor"
          style={{
            width: "clamp(180px, 32vh, 460px)",
            height: "clamp(180px, 32vh, 460px)",
          }}
        >
          <CockSprite
            seed={cock.seed}
            tokenId={cock.tokenId}
            fill
            mode="idle"
          />
        </div>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/40">
          <div className="gs-panel px-6 py-5 text-center space-y-2">
            <p className="gs-scene-title text-[14px] tracking-[0.3em]">
              No fighter yet
            </p>
            <p className="text-[8px] uppercase text-[var(--text-muted)] tracking-widest">
              open the menu and tap HATCHERY to begin
            </p>
          </div>
        </div>
      )}

      <style jsx>{`
        /* Mobile: ActionBar is OUTSIDE the scene canvas, so 8% from the
           canvas bottom plants the cock right on the floor of the coop. */
        .gs-cock-floor { bottom: 8%; }
        /* Desktop: ActionBar floats inside the viewport at bottom: 20px and
           is ~130px tall. Reserve 170-200px so the cock's feet sit ABOVE
           the dock instead of being clipped by it. */
        @media (min-width: 768px) {
          .gs-cock-floor { bottom: 180px; }
        }
        @media (min-width: 1280px) {
          .gs-cock-floor { bottom: 210px; }
        }
      `}</style>
    </div>
  );
}
