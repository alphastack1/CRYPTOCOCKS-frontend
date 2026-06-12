"use client";

/**
 * Feed scene - Kitchen backdrop + "what to feed?" picker. The 3 food
 * options (Corn / Worm / Seed) are flavor over the underlying RPS 0/1/2
 * the contract uses to randomize the energy bonus.
 */
import { SceneCare } from "./SceneCare";
import { BackdropKitchen } from "../backdrops/BackdropKitchen";
import { FeedCornIcon, FeedWormIcon, FeedSeedIcon } from "./careIcons";
import type { ActiveCockData } from "@/hooks/useActiveCock";

export function SceneFeed({ cock }: { cock: ActiveCockData | null }) {
  return (
    <SceneCare
      cock={cock}
      action={0}
      Backdrop={BackdropKitchen}
      verb="Feed"
      accent="var(--accent-gold)"
      busyMode="peck"
      prompt="What's on the menu?"
      choices={[
        { label: "Corn", sub: "crunchy",  icon: FeedCornIcon },
        { label: "Worm", sub: "wriggly",  icon: FeedWormIcon },
        { label: "Seed", sub: "scattered", icon: FeedSeedIcon },
      ]}
    />
  );
}
