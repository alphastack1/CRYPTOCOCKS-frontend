"use client";

/**
 * Groom scene - Bath backdrop + "how to clean up?" picker. The 3 tool
 * options (Brush / Soap / Towel) map to RPS 0/1/2 for the contract's
 * mood-bonus randomizer.
 */
import { SceneCare } from "./SceneCare";
import { BackdropBath } from "../backdrops/BackdropBath";
import { GroomBrushIcon, GroomSoapIcon, GroomTowelIcon } from "./careIcons";
import type { ActiveCockData } from "@/hooks/useActiveCock";

export function SceneGroom({ cock }: { cock: ActiveCockData | null }) {
  return (
    <SceneCare
      cock={cock}
      action={1}
      Backdrop={BackdropBath}
      verb="Groom"
      accent="var(--accent-blue,#3aa6ff)"
      busyMode="idle"
      prompt="How are we cleaning up?"
      choices={[
        { label: "Brush", sub: "bristly", icon: GroomBrushIcon },
        { label: "Soap",  sub: "sudsy",   icon: GroomSoapIcon },
        { label: "Towel", sub: "fluffy",  icon: GroomTowelIcon },
      ]}
    />
  );
}
