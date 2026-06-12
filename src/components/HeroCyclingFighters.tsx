"use client";

import { useState, useEffect, useCallback } from "react";
import { useExampleCocks } from "@/hooks/useExampleCocks";

export function HeroCyclingFighters() {
  const { paths: exampleCocks } = useExampleCocks();

  const pickTwo = useCallback(
    (exclude?: [string, string]): [string, string] => {
      const pool = exclude
        ? exampleCocks.filter((c) => !exclude.includes(c))
        : exampleCocks;
      if (pool.length < 2) return [exampleCocks[0] ?? "/example-cocks/1.svg", exampleCocks[1] ?? "/example-cocks/2.svg"];
      const shuffled = [...pool].sort(() => Math.random() - 0.5);
      return [shuffled[0], shuffled[1]];
    },
    [exampleCocks]
  );

  const [pair, setPair] = useState<[string, string]>(["/example-cocks/1.svg", "/example-cocks/2.svg"]);
  const [fade, setFade] = useState(false);

  // Re-pick once dynamic list loads
  useEffect(() => {
    if (exampleCocks.length >= 2) {
      setPair(pickTwo());
    }
  }, [exampleCocks.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const cycle = useCallback(() => {
    setFade(true);
    setTimeout(() => {
      setPair((prev) => pickTwo(prev));
      setFade(false);
    }, 200);
  }, [pickTwo]);

  useEffect(() => {
    const iv = setInterval(cycle, 2500);
    return () => clearInterval(iv);
  }, [cycle]);

  return (
    <>
      {/* Fighter 1 */}
      <div className="fighter-enter-left flex flex-col items-center gap-2">
        <div className="relative w-full aspect-square max-w-[140px] sm:max-w-[200px] border-4 border-[var(--accent-red)] bg-black/80 overflow-hidden shadow-[4px_4px_0_0_#000,0_0_20px_rgba(255,62,62,0.3)] mx-auto">
          <img
            src={pair[0]}
            alt="Fighter 1"
            className={`absolute inset-0 w-full h-full object-contain image-pixelated transition-opacity duration-200 ${fade ? "opacity-0" : "opacity-100"}`}
          />
          <div className="absolute bottom-0 left-0 right-0 bg-[var(--accent-red)] py-0.5 text-center">
            <span className="text-[7px] sm:text-[8px] font-black text-white">CHALLENGER</span>
          </div>
        </div>
        {/* Health bar P1 */}
        <div className="w-full max-w-[140px] sm:max-w-[200px]">
          <div className="bar-retro">
            <div className="h-full bar-fill-red bar-animated" style={{ width: "85%" }} />
          </div>
        </div>
      </div>

      {/* VS */}
      <div className="flex flex-col items-center gap-1">
        <span className="vs-impact text-4xl sm:text-5xl md:text-6xl font-black text-white italic">VS</span>
        <div className="bg-[var(--accent-red)] border-2 border-black px-2 py-0.5 shadow-[2px_2px_0_0_#000]">
          <span className="text-[7px] sm:text-[8px] font-black text-white italic animate-flicker">LIVE</span>
        </div>
      </div>

      {/* Fighter 2 */}
      <div className="fighter-enter-right flex flex-col items-center gap-2">
        <div className="relative w-full aspect-square max-w-[140px] sm:max-w-[200px] border-4 border-[var(--accent-blue)] bg-black/80 overflow-hidden shadow-[4px_4px_0_0_#000,0_0_20px_rgba(0,162,255,0.3)] mx-auto">
          <img
            src={pair[1]}
            alt="Fighter 2"
            className={`absolute inset-0 w-full h-full object-contain image-pixelated scale-x-[-1] transition-opacity duration-200 ${fade ? "opacity-0" : "opacity-100"}`}
          />
          <div className="absolute bottom-0 left-0 right-0 bg-[var(--accent-blue)] py-0.5 text-center">
            <span className="text-[7px] sm:text-[8px] font-black text-white">DEFENDER</span>
          </div>
        </div>
        {/* Health bar P2 */}
        <div className="w-full max-w-[140px] sm:max-w-[200px]">
          <div className="bar-retro">
            <div className="h-full bar-fill-blue bar-animated" style={{ width: "70%" }} />
          </div>
        </div>
      </div>
    </>
  );
}
