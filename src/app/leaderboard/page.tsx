"use client";

import { useState } from "react";
import { usePublicClient } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { formatEther } from "viem";
import { Navbar } from "@/components/Navbar";
import { CONTRACT_ADDRESSES } from "@/config/contracts";
import { MAX_TOKEN_ID, STALE_TIME_MS, QUERY_RETRY_COUNT, QUERY_RETRY_DELAY_MS } from "@/config/app-config";
import { NFT_READ_ABI } from "@/abis";
import Link from "next/link";
import { CockNameLabel } from "@/components/CockNameLabel";

type CockRow = { tokenId: bigint; lockedEth: bigint; level: number };

const PAGE_SIZE = 25;
const MULTICALL_CHUNK = 200;

export default function LeaderboardPage() {
  const [tab, setTab] = useState<"level" | "stake">("level");
  const [page, setPage] = useState(0);
  const publicClient = usePublicClient();

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["leaderboard", publicClient?.chain?.id],
    queryFn: async (): Promise<CockRow[]> => {
      if (!publicClient) return [];

      const allIds = Array.from({ length: MAX_TOKEN_ID }, (_, i) => BigInt(i));
      const results: CockRow[] = [];

      // Batch reads using multicall in chunks
      for (let start = 0; start < allIds.length; start += MULTICALL_CHUNK) {
        const chunk = allIds.slice(start, start + MULTICALL_CHUNK);
        const calls = chunk.map((id) => ({
          address: CONTRACT_ADDRESSES.NFT as `0x${string}`,
          abi: NFT_READ_ABI,
          functionName: "cocks" as const,
          args: [id] as const,
        }));

        const batch = await publicClient.multicall({ contracts: calls });

        for (let i = 0; i < batch.length; i++) {
          const r = batch[i];
          if (r.status !== "success" || !r.result) continue;
          const c = r.result as unknown;
          const lockedEth = Array.isArray(c) ? c[0] : (c as { lockedEth?: bigint }).lockedEth;
          const level = Array.isArray(c) ? c[2] : (c as { level?: number }).level;
          if (lockedEth == null || level == null) continue;
          if (lockedEth === 0n && Number(level) === 0) continue;
          results.push({ tokenId: chunk[i], lockedEth: lockedEth as bigint, level: Number(level) });
        }
      }

      return results;
    },
    enabled: Boolean(publicClient),
    staleTime: STALE_TIME_MS,
    retry: QUERY_RETRY_COUNT,
    retryDelay: (attemptIndex) => QUERY_RETRY_DELAY_MS * Math.pow(2, attemptIndex),
  });

  const sortedByLevel = [...rows].sort((a, b) => {
    if (b.level !== a.level) return b.level - a.level;
    return Number(b.lockedEth - a.lockedEth);
  });
  const sortedByStake = [...rows].sort((a, b) => Number(b.lockedEth - a.lockedEth));
  const list = tab === "level" ? sortedByLevel : sortedByStake;
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const clampedPage = Math.min(page, totalPages - 1);
  const pageItems = list.slice(clampedPage * PAGE_SIZE, (clampedPage + 1) * PAGE_SIZE);


  return (
    <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] sunburst-bg relative overflow-hidden">
      <div className="scanlines" />
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 py-8 sm:py-12 relative z-10">
        <div className="text-center mb-8">
          <h1 className="header-arcade italic text-[var(--accent-gold)] mb-2">LEADERBOARD</h1>
          <p className="text-[8px] uppercase tracking-[0.4em] text-[var(--text-muted)]">THE PECKING ORDER</p>
        </div>

        <div className="max-w-3xl mx-auto space-y-4">
          <div className="flex border-b-4 border-black">
            <button
              type="button"
              onClick={() => { setTab("level"); setPage(0); }}
              className={`flex-1 min-h-[44px] px-4 py-3 text-[10px] font-black uppercase tracking-wider border-4 border-b-0 border-black -mb-0.5 ${
                tab === "level" ? "bg-[var(--accent-gold)] text-black" : "bg-[var(--bg-panel)] text-[var(--text-muted)]"
              }`}
            >
              BY LEVEL
            </button>
            <button
              type="button"
              onClick={() => { setTab("stake"); setPage(0); }}
              className={`flex-1 min-h-[44px] px-4 py-3 text-[10px] font-black uppercase tracking-wider border-4 border-b-0 border-black border-l-0 -mb-0.5 ${
                tab === "stake" ? "bg-[var(--accent-gold)] text-black" : "bg-[var(--bg-panel)] text-[var(--text-muted)]"
              }`}
            >
              BY STAKE
            </button>
          </div>

          <div className="panel-bevel p-5 sm:p-7">
            {isLoading ? (
              <p className="text-[10px] uppercase tracking-[0.5em] text-[var(--accent-gold)] animate-pulse">LOADING...</p>
            ) : pageItems.length === 0 ? (
              <p className="text-[10px] uppercase text-[var(--text-muted)]">The roost is empty. Be the first cock.</p>
            ) : (
              <div className="space-y-3">
                {pageItems.map((row, idx) => {
                  const globalIdx = clampedPage * PAGE_SIZE + idx;
                  const rankClass = globalIdx === 0 ? "rank-gold" : globalIdx === 1 ? "rank-silver" : globalIdx === 2 ? "rank-bronze" : "";
                  const rankBadge = globalIdx === 0 ? "/img/rank-gold.png" : globalIdx === 1 ? "/img/rank-silver.png" : globalIdx === 2 ? "/img/rank-bronze.png" : null;
                  const isTopThree = globalIdx < 3;
                  return (
                    <Link
                      key={String(row.tokenId)}
                      href={`/cock/${String(row.tokenId)}`}
                      className={`panel-inset p-3 sm:p-4 flex items-center justify-between gap-3 no-underline hover:bg-[var(--bg-panel)] transition-colors cursor-pointer ${isTopThree ? "border-2" : ""}`}
                      style={isTopThree ? { borderColor: globalIdx === 0 ? "var(--accent-gold)" : globalIdx === 1 ? "#c0c0c0" : "#cd7f32" } : undefined}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`text-lg sm:text-xl font-black ${rankClass}`} style={{ minWidth: "2rem", textAlign: "center" }}>
                          {rankBadge ? (
                            <img src={rankBadge} alt={`#${globalIdx + 1}`} className="w-6 h-6 sm:w-7 sm:h-7 image-pixelated inline-block" />
                          ) : (
                            `#${globalIdx + 1}`
                          )}
                        </span>
                        <div>
                          <CockNameLabel tokenId={row.tokenId} className="text-[10px] sm:text-[11px] font-black text-white block" />
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <span className="text-[8px] font-black text-[var(--accent-gold)]">LVL {row.level}</span>
                            <span className="text-[8px] text-[var(--text-muted)]">·</span>
                            <span className="text-[8px] font-black text-[var(--accent-red)]">{parseFloat(formatEther(row.lockedEth)).toFixed(4)} MNT</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {/* Level pips - arcade power gauge */}
                        <div className="hidden sm:flex items-center gap-1" title={`Level ${row.level}`}>
                          {Array.from({ length: 5 }, (_, pip) => (
                            <div
                              key={pip}
                              className={`w-3 h-3 border-2 border-black ${
                                pip < row.level
                                  ? "bg-[var(--accent-gold)] shadow-[0_0_4px_var(--accent-gold)]"
                                  : "bg-[#1a1a1a]"
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-[10px] font-black text-[var(--accent-gold)] uppercase">→</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={clampedPage === 0}
                  className="btn-retro min-h-[32px] px-3 py-1 text-[8px] disabled:opacity-30"
                >
                  PREV
                </button>
                <span className="text-[9px] font-black text-[var(--text-muted)] tabular-nums">
                  {clampedPage + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  disabled={clampedPage >= totalPages - 1}
                  className="btn-retro min-h-[32px] px-3 py-1 text-[8px] disabled:opacity-30"
                >
                  NEXT
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
