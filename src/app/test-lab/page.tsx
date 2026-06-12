"use client";

/**
 * Sprite-engine verification page. Renders the same cock TWO ways and shows
 * them side by side:
 *   1. Client-side via our new renderCockSVG() (transparent BG, pose system)
 *   2. Original on-chain SVG from tokenURI() (with BG color + pattern)
 *
 * If the cock LAYERS match (body / wing / headgear / beak look identical
 * apart from the BG), the trait-data extraction + render pipeline is correct.
 * Then we cycle through poses to confirm animation works.
 *
 * Dev-only: in production builds this page renders a notFound() page so it
 * never ends up indexable. We keep the file because it's invaluable for
 * verifying any future sprite tweaks against the contract.
 */
import { useEffect, useMemo, useState } from "react";
import { notFound } from "next/navigation";
import { usePublicClient } from "wagmi";
import { CONTRACT_ADDRESSES } from "@/config/contracts";
import { renderCockSVG, type Pose } from "@/sprites/render";

const POSES: Pose[] = [
  "idle", "blink", "walk-a", "walk-b", "peck", "sleep", "win",
  "burn-1", "burn-2", "burn-3", "burn-4", "burn-5",
];

export default function SpriteTestLab() {
  // 404 in production so the dev tool isn't crawlable / publicly clickable.
  if (process.env.NODE_ENV === "production") notFound();
  const publicClient = usePublicClient();
  const [tokenId, setTokenId] = useState(14);
  const [pose, setPose] = useState<Pose>("idle");
  const [onChainSvg, setOnChainSvg] = useState<string | null>(null);
  const [seed, setSeed] = useState<string | null>(null);

  // Fetch the on-chain seed + image for the given token
  useEffect(() => {
    if (!publicClient) return;
    let cancelled = false;
    (async () => {
      try {
        const cocks = await publicClient.readContract({
          address: CONTRACT_ADDRESSES.NFT,
          abi: [
            {
              type: "function",
              name: "cocks",
              stateMutability: "view",
              inputs: [{ name: "tokenId", type: "uint256" }],
              outputs: [
                { name: "lockedEth", type: "uint256" },
                { name: "seed", type: "string" },
                { name: "level", type: "uint16" },
                { name: "inBattle", type: "bool" },
                { name: "mood", type: "uint8" },
                { name: "energy", type: "uint8" },
                { name: "grit", type: "uint8" },
              ],
            },
          ] as const,
          functionName: "cocks",
          args: [BigInt(tokenId)],
        });
        const seedStr = (cocks as readonly unknown[])[1] as string;
        if (cancelled) return;
        setSeed(seedStr);

        const uri = await publicClient.readContract({
          address: CONTRACT_ADDRESSES.NFT,
          abi: [
            {
              type: "function",
              name: "tokenURI",
              stateMutability: "view",
              inputs: [{ name: "tokenId", type: "uint256" }],
              outputs: [{ type: "string" }],
            },
          ] as const,
          functionName: "tokenURI",
          args: [BigInt(tokenId)],
        });
        if (typeof uri === "string" && uri.startsWith("data:application/json;base64,")) {
          const json = JSON.parse(atob(uri.split(",")[1]));
          if (!cancelled && json.image?.startsWith("data:image/svg+xml;base64,")) {
            setOnChainSvg(atob(json.image.split(",")[1]));
          }
        }
      } catch (e) {
        console.error(e);
      }
    })();
    return () => { cancelled = true; };
  }, [publicClient, tokenId]);

  const clientSvg = useMemo(() => {
    if (!seed) return null;
    return renderCockSVG({ seed, tokenId, pose, pixelSize: 360 });
  }, [seed, tokenId, pose]);

  return (
    <main className="min-h-screen bg-black text-white p-6 font-mono">
      <h1 className="text-xl font-bold mb-4">Sprite Engine Test Lab</h1>
      <div className="flex gap-4 mb-6 flex-wrap items-center">
        <label className="text-sm">
          Token ID:{" "}
          <input
            type="number"
            value={tokenId}
            onChange={(e) => setTokenId(Number(e.target.value))}
            className="bg-zinc-800 border border-zinc-600 px-2 py-1 w-20 text-white"
          />
        </label>
        <span className="text-sm text-zinc-400">seed: {seed ?? "(loading…)"}</span>
      </div>

      <div className="flex gap-2 mb-6 flex-wrap">
        {POSES.map((p) => (
          <button
            key={p}
            onClick={() => setPose(p)}
            className={`px-3 py-1 border-2 text-xs font-bold uppercase ${
              pose === p
                ? "bg-yellow-400 text-black border-yellow-400"
                : "bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-zinc-400"
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div>
          <h2 className="text-sm font-bold mb-2 text-yellow-400">
            CLIENT (renderCockSVG) — pose: {pose}
          </h2>
          <div className="bg-zinc-900 p-4 inline-block">
            <div
              style={{ imageRendering: "pixelated", width: 360, height: 360 }}
              dangerouslySetInnerHTML={{ __html: clientSvg ?? "<div></div>" }}
            />
          </div>
          <p className="text-xs text-zinc-500 mt-2">
            Transparent background — would be composited over a scene backdrop
          </p>
        </div>

        <div>
          <h2 className="text-sm font-bold mb-2 text-cyan-400">
            ON-CHAIN (tokenURI) — for comparison
          </h2>
          <div className="bg-zinc-900 p-4 inline-block">
            <div
              style={{ imageRendering: "pixelated", width: 360, height: 360 }}
              dangerouslySetInnerHTML={{ __html: onChainSvg ?? "<div></div>" }}
            />
          </div>
          <p className="text-xs text-zinc-500 mt-2">
            Has BG color + pattern. Body / wings / headgear / beak should match the client render at pose=idle.
          </p>
        </div>
      </div>

      <p className="text-xs text-zinc-500 mt-8">
        Verification: when pose=idle, the cock outline / colors should be identical on both sides.
        Switching pose mutates the client render only.
      </p>
    </main>
  );
}
