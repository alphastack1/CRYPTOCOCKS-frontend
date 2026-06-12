import type { Metadata } from "next";
import { GameShell } from "@/components/game/GameShell";

export const metadata: Metadata = {
  title: "Play - CryptoCocks",
  description: "Hatch, raise, fight, bet. Mantle on-chain.",
};

/**
 * The play page hosts GameShell. On mobile the shell is a stacked 480px
 * column. On desktop the shell fills the whole viewport with the scene
 * as the canvas and floating HUD overlays - no external arcade backdrop
 * needed (the scene art IS the backdrop).
 */
export default function PlayPage() {
  return (
    <div className="play-stage">
      <GameShell />
    </div>
  );
}
