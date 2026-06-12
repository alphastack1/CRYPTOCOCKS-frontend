"use client";

/**
 * Vault scene - the player's collection of cocks shown as a grid.
 * Every owned cock is visible at once so the player can scan, compare,
 * and pick which one to make active or send to fight.
 *
 * Per-tile actions:
 *   - Tap the tile: select the cock as the active fighter (the cock
 *     shown in the CockCard and used by the Coop / Care scenes).
 *   - Send-to-arena CTA: creates an arena challenge with that cock
 *     (calls CocksArena.createChallenge(tokenId)).
 *
 * The grid scales: 2 columns on mobile, 3-4 on desktop. Each tile shows
 * the cock on its NFT BG color so the visual matches OpenSea / tokenURI.
 */
import { useState } from "react";
import { useAccount, usePublicClient, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatEther } from "viem";
import { BackdropVault } from "../backdrops/BackdropVault";
import { CockSprite } from "../CockSprite";
import { useMyTokenIds } from "@/hooks/useMyTokenIds";
import { useActiveCock } from "@/hooks/useActiveCock";
import { useGameState } from "@/hooks/useGameState";
import { CONTRACT_ADDRESSES, ALIGNMENT_CODES } from "@/config/contracts";
import { CocksArenaABI } from "@/abis";
import { cockBgColor } from "@/sprites/render";

interface CockSummary {
  tokenId: bigint;
  seed: string;
  level: number;
  lockedEth: bigint;
  inBattle: boolean;
  name?: string;
  alignment?: number;
}

export function SceneVault() {
  const { go } = useGameState();
  const { isConnected } = useAccount();
  const publicClient = usePublicClient({ chainId: CONTRACT_ADDRESSES.chainId });
  const { tokenIds, isLoading: idsLoading } = useMyTokenIds();
  const { activeId, setActive } = useActiveCock();
  const queryClient = useQueryClient();

  // Tx flow for "Send to Arena" (createChallenge).
  const [pendingChallengeFor, setPendingChallengeFor] = useState<bigint | null>(null);
  const { writeContract, data: txHash, isPending: isSigning, reset: resetTx } = useWriteContract();
  const { isLoading: isWaiting, isSuccess: txSuccess } =
    useWaitForTransactionReceipt({ hash: txHash });

  if (txSuccess && pendingChallengeFor !== null) {
    // After tx confirm: invalidate challenges + route to arena where the
    // new challenge will appear in OPEN. Use queueMicrotask so we leave
    // the render cleanly.
    queueMicrotask(() => {
      queryClient.invalidateQueries({ queryKey: ["arenaChallenges"] });
      queryClient.invalidateQueries({ queryKey: ["activeCockData"] });
      setPendingChallengeFor(null);
      resetTx();
      go("arena");
    });
  }

  // Multicall every owned cock's summary in one shot.
  const { data: cocks = [] } = useQuery({
    queryKey: ["vaultCocks", publicClient?.chain?.id ?? 0, tokenIds.map(String)],
    queryFn: async (): Promise<CockSummary[]> => {
      if (!publicClient || tokenIds.length === 0) return [];
      const calls: Array<{ address: `0x${string}`; abi: typeof ABI; functionName: "cocks" | "cockNames" | "alignment"; args: readonly [bigint] }> = [];
      for (const id of tokenIds) {
        calls.push({ address: CONTRACT_ADDRESSES.NFT, abi: ABI, functionName: "cocks", args: [id] });
        calls.push({ address: CONTRACT_ADDRESSES.NFT, abi: ABI, functionName: "cockNames", args: [id] });
        calls.push({ address: CONTRACT_ADDRESSES.NFT, abi: ABI, functionName: "alignment", args: [id] });
      }
      const res = await publicClient.multicall({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        contracts: calls as any,
        allowFailure: true,
      });
      const out: CockSummary[] = [];
      for (let i = 0; i < tokenIds.length; i++) {
        const id = tokenIds[i];
        const r0 = res[i * 3];
        const r1 = res[i * 3 + 1];
        const r2 = res[i * 3 + 2];
        if (!r0 || r0.status !== "success") continue;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const c = r0.result as any;
        const name = r1 && r1.status === "success" ? String(r1.result) : undefined;
        const alignment = r2 && r2.status === "success" ? Number(r2.result) : undefined;
        out.push({
          tokenId: id,
          lockedEth: c.lockedEth ?? c[0],
          seed: c.seed ?? c[1],
          level: Number(c.level ?? c[2]),
          inBattle: Boolean(c.inBattle ?? c[3]),
          name: name || undefined,
          alignment,
        });
      }
      // Active cock first, then by level desc, then by tokenId desc (newest first)
      out.sort((a, b) => {
        if (a.tokenId === activeId) return -1;
        if (b.tokenId === activeId) return 1;
        if (b.level !== a.level) return b.level - a.level;
        return Number(b.tokenId - a.tokenId);
      });
      return out;
    },
    enabled: Boolean(publicClient && tokenIds.length > 0),
    staleTime: 0,
    refetchOnMount: "always",
  });

  const loaded = !idsLoading;
  const ownsAny = tokenIds.length > 0;

  const handleSendToArena = (tokenId: bigint) => {
    setPendingChallengeFor(tokenId);
    writeContract({
      address: CONTRACT_ADDRESSES.ARENA,
      abi: CocksArenaABI as unknown as readonly unknown[],
      functionName: "createChallenge",
      args: [tokenId],
    });
  };

  // Overlay states share the backdrop instead of going blank.
  const overlay =
    !isConnected ? <Overlay headline="Insert coin" sub="Connect wallet to see your collection" />
    : !loaded ? <Overlay headline="Opening the vault…" sub="Scanning owned fighters" pulse />
    : !ownsAny ? <Overlay headline="No fighters yet" sub="Hatch one from the menu" actionLabel="Go to Hatchery" onAction={() => go("mint")} />
    : null;

  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0"><BackdropVault /></div>

      {/* Title strip — offset on desktop so it sits below the floating CockCard */}
      <div className="absolute top-3 md:top-[80px] left-0 right-0 z-10 text-center pointer-events-none">
        <p className="gs-scene-title text-[16px] sm:text-[20px] tracking-[0.3em]">
          Your Vault
        </p>
        <p className="text-[7px] uppercase tracking-[0.3em] text-[var(--text-muted)] mt-1">
          {ownsAny ? `${cocks.length} fighter${cocks.length === 1 ? "" : "s"}` : "no fighters yet"}
        </p>
      </div>

      {/* Grid of cocks. Top reserves 56px for title strip, bottom uses
          the shared scene-dock spacing so nothing is hidden by the
          floating ActionBar on desktop. */}
      {!overlay && (
        <div className="absolute left-0 right-0 gs-scene-top gs-scene-dock z-10 overflow-y-auto px-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 pb-3 max-w-4xl mx-auto">
            {cocks.map((c) => (
              <CockTile
                key={c.tokenId.toString()}
                cock={c}
                isActive={c.tokenId === activeId}
                isSendingPending={pendingChallengeFor === c.tokenId && (isSigning || isWaiting)}
                onSetActive={() => setActive(c.tokenId)}
                onSendToArena={() => handleSendToArena(c.tokenId)}
              />
            ))}
            {/* "+ Hatch new fighter" tile — same footprint as a cock tile so it
                slots cleanly into the grid. Lives here instead of behind the
                gear icon because hatching is a real player action, not a
                setting. (User feedback: settings is for backend stuff.) */}
            <HatchTile onTap={() => go("mint")} />
          </div>
        </div>
      )}

      {overlay}
    </div>
  );
}

function CockTile({
  cock,
  isActive,
  isSendingPending,
  onSetActive,
  onSendToArena,
}: {
  cock: CockSummary;
  isActive: boolean;
  isSendingPending: boolean;
  onSetActive: () => void;
  onSendToArena: () => void;
}) {
  const align = cock.alignment !== undefined ? ALIGNMENT_CODES[cock.alignment] : null;
  const displayName = cock.name || `#${cock.tokenId}`;
  const bg = cockBgColor(cock.seed, cock.tokenId);

  return (
    <div
      className={`
        relative gs-panel transition-all hover:-translate-y-0.5
        ${isActive ? "" : ""}
      `}
      style={isActive ? { borderColor: "var(--accent-gold)", boxShadow: "inset 0 0 0 2px rgba(255,204,0,0.6), 6px 6px 0 0 rgba(0,0,0,0.8)" } : undefined}
    >
      {isActive && (
        <span className="absolute top-1 left-1 z-10 text-[7px] font-black uppercase tracking-widest bg-[var(--accent-gold)] text-black px-1.5 py-0.5 border-2 border-black shadow-[1px_1px_0_0_#000]">
          ACTIVE
        </span>
      )}
      {cock.inBattle && (
        <span className="absolute top-1 right-1 z-10 text-[7px] font-black uppercase tracking-widest bg-[var(--accent-red)] text-white px-1.5 py-0.5 border-2 border-black shadow-[1px_1px_0_0_#000] animate-pulse">
          IN BATTLE
        </span>
      )}

      {/* Sprite tile with the chunky white-halo pixel border */}
      <button
        type="button"
        onClick={onSetActive}
        aria-label={`Set ${displayName} as active`}
        className="block w-full aspect-square overflow-hidden border-b-2 border-black"
        style={{ background: bg }}
      >
        <CockSprite seed={cock.seed} tokenId={cock.tokenId} fill mode="idle" />
      </button>

      {/* Metadata + actions */}
      <div className="p-2 space-y-1.5">
        <p className="gs-scene-title text-[11px] tracking-[0.16em] truncate" title={displayName}>
          {displayName}
        </p>
        <div className="flex items-center gap-1 flex-wrap">
          <span className="text-[7px] font-black px-1 py-0.5 bg-[var(--accent-red)] text-white border-2 border-black shadow-[1px_1px_0_0_#000]">
            LV {cock.level}
          </span>
          {align && (
            <span className="text-[7px] font-black px-1 py-0.5 bg-[#1a1a1a] text-[var(--accent-gold)] border-2 border-black shadow-[1px_1px_0_0_#000]">
              {align}
            </span>
          )}
          <span className="text-[8px] font-black text-[var(--accent-gold)] ml-auto">
            {parseFloat(formatEther(cock.lockedEth)).toFixed(2)} MNT
          </span>
        </div>
        <button
          type="button"
          onClick={onSendToArena}
          disabled={cock.inBattle || isSendingPending}
          className="gs-btn w-full h-[32px] text-[9px]"
        >
          {isSendingPending ? "SIGN…" : cock.inBattle ? "IN BATTLE" : "Send to Arena"}
        </button>
      </div>
    </div>
  );
}

/** "+ Hatch new fighter" tile that slots into the vault grid. Same shape
 *  and footprint as a CockTile so the grid layout stays uniform. Big gold
 *  pixel `+` glyph in the sprite slot + a chunky HATCH button below. */
function HatchTile({ onTap }: { onTap: () => void }) {
  return (
    <div className="relative gs-panel transition-all hover:-translate-y-0.5 border-dashed" style={{ borderColor: "var(--accent-gold)" }}>
      <button
        type="button"
        onClick={onTap}
        aria-label="Hatch a new fighter"
        className="block w-full aspect-square overflow-hidden border-b-2 border-black relative stripe-pattern"
        style={{ background: "linear-gradient(180deg, #2a1f00 0%, #0e0a00 100%)" }}
      >
        <span
          aria-hidden
          className="absolute inset-0 flex items-center justify-center text-[64px] sm:text-[80px] font-black text-[var(--accent-gold)] leading-none"
          style={{ textShadow: "3px 3px 0 var(--accent-red-dark), 0 0 30px rgba(255,204,0,0.4)", WebkitTextStroke: "2px #000" }}
        >
          +
        </span>
      </button>
      <div className="p-2 space-y-1.5">
        <p className="gs-scene-title text-[11px] tracking-[0.16em] truncate">
          New Fighter
        </p>
        <p className="text-[7px] uppercase tracking-widest text-[var(--text-muted)] truncate">
          Hatch one from scratch
        </p>
        <button
          type="button"
          onClick={onTap}
          className="gs-btn gs-btn-gold w-full h-[32px] text-[9px]"
        >
          + Hatch
        </button>
      </div>
    </div>
  );
}

function Overlay({ headline, sub, pulse, actionLabel, onAction }: { headline: string; sub: string; pulse?: boolean; actionLabel?: string; onAction?: () => void }) {
  return (
    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/60 p-6 text-center">
      <p className={`gs-scene-title text-[14px] tracking-[0.3em] ${pulse ? "animate-pulse" : ""}`}>
        {headline}
      </p>
      <p className="text-[8px] uppercase text-[var(--text-muted)] tracking-widest max-w-xs">
        {sub}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="gs-btn gs-btn-gold mt-3 px-4 py-2 text-[10px]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

const ABI = [
  {
    type: "function", name: "cocks", stateMutability: "view",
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
  {
    type: "function", name: "cockNames", stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ type: "string" }],
  },
  {
    type: "function", name: "alignment", stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ type: "uint8" }],
  },
] as const;
