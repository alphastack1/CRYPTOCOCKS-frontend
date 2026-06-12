"use client";

/**
 * Ranks (leaderboard) scene - sorted list of every active cock, by level
 * or by locked MNT. Same scan-the-token-ID-range pattern as the legacy
 * /leaderboard page, but presented as a scrolling list inside the game
 * shell rather than its own webpage.
 *
 * Tapping a row drills into the cock detail scene (not yet wired -
 * routes to `cock` placeholder for now).
 */
import { useState } from "react";
import { usePublicClient } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { formatEther } from "viem";
import { BackdropRanks } from "../backdrops/BackdropRanks";
import { CONTRACT_ADDRESSES } from "@/config/contracts";
import { MAX_TOKEN_ID } from "@/config/app-config";
import { NFT_READ_ABI } from "@/abis";
import { useGameState } from "@/hooks/useGameState";

type Row = { tokenId: bigint; lockedEth: bigint; level: number; name: string };

const MULTICALL_CHUNK = 200;
const KNOWN_MAX_LS_KEY = "cryptococks:knownMaxTokenId";

/** Read the highest-observed tokenId cached by useMyTokenIds. Lets us scan
 *  a tighter range than 0..MAX_TOKEN_ID so the leaderboard loads in 1-2s
 *  on testnet instead of 5-10s. We add a buffer for newly-minted tokens. */
function readKnownMax(): number {
  if (typeof window === "undefined") return 0;
  const raw = window.localStorage.getItem(KNOWN_MAX_LS_KEY);
  const n = raw ? Number(raw) : 0;
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function SceneRanks() {
  const { go } = useGameState();
  const [tab, setTab] = useState<"level" | "stake">("level");
  const publicClient = usePublicClient();

  const { data: rows = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["leaderboard", publicClient?.chain?.id],
    queryFn: async (): Promise<Row[]> => {
      if (!publicClient) return [];
      // Scan up to cached-max + 32 (covers any recent mints) instead of the
      // full MAX_TOKEN_ID. Falls back to 128 if we've never scanned before
      // so a first-time visitor still sees recent cocks without a 10s wait.
      const cachedMax = readKnownMax();
      const upper = Math.min(Math.max(cachedMax + 32, 128), MAX_TOKEN_ID);
      const ids = Array.from({ length: upper + 1 }, (_, i) => BigInt(i));
      const out: Row[] = [];
      for (let start = 0; start < ids.length; start += MULTICALL_CHUNK) {
        const chunk = ids.slice(start, start + MULTICALL_CHUNK);
        // Two calls per token: cocks() for level/locked, cockNames() for display name.
        const calls: Array<{ address: `0x${string}`; abi: typeof NFT_READ_ABI; functionName: "cocks" | "cockNames"; args: readonly [bigint] }> = [];
        for (const id of chunk) {
          calls.push({ address: CONTRACT_ADDRESSES.NFT, abi: NFT_READ_ABI, functionName: "cocks", args: [id] });
          calls.push({ address: CONTRACT_ADDRESSES.NFT, abi: NFT_READ_ABI, functionName: "cockNames", args: [id] });
        }
        const batch = await publicClient.multicall({
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          contracts: calls as any,
          allowFailure: true,
        });
        for (let i = 0; i < chunk.length; i++) {
          const r0 = batch[i * 2];
          const r1 = batch[i * 2 + 1];
          if (!r0 || r0.status !== "success") continue;
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const c = r0.result as any;
          const lockedEth = (c.lockedEth ?? c[0]) as bigint | undefined;
          const level = Number(c.level ?? c[2]);
          if (lockedEth == null || level === 0 && lockedEth === 0n) continue;
          const name = r1 && r1.status === "success" ? String(r1.result) : "";
          out.push({ tokenId: chunk[i], lockedEth, level, name: name || `#${chunk[i]}` });
        }
      }
      return out;
    },
    enabled: Boolean(publicClient),
    staleTime: 5 * 60 * 1000,
  });

  const sortedByLevel = [...rows].sort((a, b) =>
    b.level !== a.level ? b.level - a.level : Number(b.lockedEth - a.lockedEth)
  );
  const sortedByStake = [...rows].sort((a, b) => Number(b.lockedEth - a.lockedEth));
  const list = tab === "level" ? sortedByLevel : sortedByStake;

  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0"><BackdropRanks /></div>

      {/* Title - pushed below the floating CockCard on desktop */}
      <div className="absolute top-3 md:top-[80px] left-0 right-0 z-10 text-center pointer-events-none">
        <p className="gs-scene-title text-[16px] sm:text-[20px] tracking-[0.3em]">
          PECKING ORDER
        </p>
      </div>

      {/* Tab switcher */}
      <div className="absolute top-[44px] md:top-[120px] left-1/2 -translate-x-1/2 z-10 flex gap-1 border-2 border-black bg-[#0a0a0a] p-1 shadow-[3px_3px_0_0_#000]">
        <button
          type="button"
          onClick={() => setTab("level")}
          className={`px-4 py-1.5 text-[9px] font-black uppercase tracking-widest border-2 border-black transition-all ${
            tab === "level"
              ? "bg-[var(--accent-gold)] text-black shadow-[inset_0_2px_0_0_rgba(255,255,255,0.3)]"
              : "bg-[#1a1a1a] text-[var(--text-muted)] hover:text-[var(--accent-gold)]"
          }`}
        >
          By Level
        </button>
        <button
          type="button"
          onClick={() => setTab("stake")}
          className={`px-4 py-1.5 text-[9px] font-black uppercase tracking-widest border-2 border-black transition-all ${
            tab === "stake"
              ? "bg-[var(--accent-gold)] text-black shadow-[inset_0_2px_0_0_rgba(255,255,255,0.3)]"
              : "bg-[#1a1a1a] text-[var(--text-muted)] hover:text-[var(--accent-gold)]"
          }`}
        >
          By Stake
        </button>
      </div>

      {/* Scrolling list. gs-scene-dock applies the responsive bottom
          inset so the last few list rows aren't hidden under the
          floating ActionBar on desktop. */}
      <div className="absolute left-1/2 -translate-x-1/2 top-[88px] md:top-[170px] gs-scene-dock z-10 w-full max-w-md px-3 overflow-y-auto">
        <div className="space-y-1.5">
          {isLoading && (
            <p className="gs-scene-title text-center text-[11px] tracking-[0.3em] animate-pulse py-4">
              Reading the chain…
            </p>
          )}
          {!isLoading && isError && (
            <div className="gs-panel text-center py-4 px-3 space-y-2">
              <p className="gs-scene-title text-[11px] tracking-[0.3em]" style={{ color: "var(--accent-red)" }}>
                RPC scan failed
              </p>
              <p className="text-[8px] uppercase tracking-widest text-[var(--text-muted)]">
                Public Mantle RPCs sometimes drop big multicalls. Try again.
              </p>
              <button
                type="button"
                onClick={() => refetch()}
                className="gs-btn gs-btn-gold mt-2 px-3 py-1.5 text-[10px]"
              >
                Retry
              </button>
            </div>
          )}
          {!isLoading && !isError && list.length === 0 && (
            <div className="gs-panel text-center py-5 px-3 space-y-2">
              <p className="gs-scene-title text-[12px] tracking-[0.3em]">
                No fighters yet
              </p>
              <p className="text-[8px] uppercase tracking-widest text-[var(--text-muted)]">
                Be the first to hatch one.
              </p>
              <button
                type="button"
                onClick={() => go("mint")}
                className="gs-btn gs-btn-gold mt-2 px-3 py-1.5 text-[10px]"
              >
                Hatch a fighter
              </button>
            </div>
          )}
          {list.map((row, i) => {
            const rankClass = i === 0 ? "rank-gold" : i === 1 ? "rank-silver" : i === 2 ? "rank-bronze" : "text-[var(--accent-gold)]";
            return (
              <button
                key={row.tokenId.toString()}
                type="button"
                onClick={() => go("cock", { id: row.tokenId.toString() })}
                className="gs-panel w-full flex items-center gap-3 px-3 py-2 transition-all hover:-translate-y-px text-left"
              >
                <span className={`text-[12px] font-black tracking-widest w-7 text-right shrink-0 ${rankClass}`}>
                  {i + 1}
                </span>
                <span className="flex-1 min-w-0 text-[11px] font-black uppercase italic text-[var(--text-primary)] truncate">
                  {row.name}
                </span>
                <span className="text-[8px] font-black px-1.5 py-0.5 bg-[var(--accent-red)] text-white border-2 border-black shadow-[1px_1px_0_0_#000] shrink-0">
                  LV {row.level}
                </span>
                <span className="text-[8px] font-black text-[var(--accent-gold)] shrink-0 w-16 text-right">
                  {parseFloat(formatEther(row.lockedEth)).toFixed(2)} MNT
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
