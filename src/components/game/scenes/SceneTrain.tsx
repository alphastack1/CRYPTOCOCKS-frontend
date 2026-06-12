"use client";

/**
 * Train scene - Gym backdrop + "how hard are we going?" picker. The 3
 * technique options (Bag / Sprint / Spar) map to RPS 0/1/2 for the
 * contract's grit-bonus randomizer.
 */
import { SceneCare } from "./SceneCare";
import { BackdropGym } from "../backdrops/BackdropGym";
import { TrainBagIcon, TrainSprintIcon, TrainSparIcon } from "./careIcons";
import type { ActiveCockData } from "@/hooks/useActiveCock";

export function SceneTrain({ cock }: { cock: ActiveCockData | null }) {
  return (
    <SceneCare
      cock={cock}
      action={2}
      Backdrop={BackdropGym}
      verb="Train"
      accent="var(--accent-red)"
      busyMode="walk"
      prompt="How are we training today?"
      choices={[
        { label: "Bag",    sub: "pound it",  icon: TrainBagIcon },
        { label: "Sprint", sub: "lap it",    icon: TrainSprintIcon },
        { label: "Spar",   sub: "fight it",  icon: TrainSparIcon },
      ]}
    />
  );
}
