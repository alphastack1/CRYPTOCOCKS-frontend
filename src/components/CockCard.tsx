"use client";

import Link from "next/link";
import { formatEther } from "viem";
import { useBattleHistory } from "@/hooks/useBattleHistory";
// Living cocks have W-only history (losers burn), so we just show the win count.
import { ECONOMICS } from "@/config/contracts";
import { CockNameLabel } from "@/components/CockNameLabel";

export type CockRow = {
  tokenId: bigint;
  lockedEth: bigint;
  level: number;
  inBattle: boolean;
  tokenURI?: string;
};

/**
 * Card for one cock in The Club. The whole card is a Link to /cock/[id] -- the
 * dedicated hub for that cock (stats, care, talk, history, send-to-arena).
 *
 * The legacy inline "SEND TO ARENA" button has moved to the hub page; one
 * action per card keeps this view scannable. The `onSendToArena` /
 * `isCreating` props are accepted but currently unused - kept on the signature
 * so existing callers (ClubContent) compile while we settle the new flow.
 */
export function CockCard({
  cock,
  imageDataUrl,
}: {
  cock: CockRow;
  imageDataUrl: string | null;
  onSendToArena?: (id: bigint) => void;
  isCreating?: boolean;
  isTxPending?: boolean;
}) {
  const { wins } = useBattleHistory(cock.tokenId);

  const statusLabel = cock.inBattle ? "IN BATTLE" : "READY";
  const statusClass = cock.inBattle ? "bg-[var(--accent-red)] text-white" : "bg-[var(--accent-gold)] text-black";

  return (
    <Link
      href={`/cock/${String(cock.tokenId)}`}
      className="panel-retro p-4 group hover:-translate-y-1 active:translate-y-0 transition-transform duration-100 flex flex-col gap-3 sm:gap-4 bg-[var(--bg-panel)] no-underline cursor-pointer"
      aria-label={`Open cock #${String(cock.tokenId)}`}
    >
      <div className="aspect-square bg-black border-4 border-black relative overflow-hidden flex items-center justify-center min-h-[140px]">
        <div className="scanlines" />
        {imageDataUrl ? (
          <img
            src={imageDataUrl}
            alt={`Cock #${cock.tokenId}`}
            className="w-full h-full object-contain image-pixelated"
          />
        ) : (
          <div className="text-4xl opacity-20">?</div>
        )}
        <div className="absolute top-2 left-2 bg-[var(--accent-red)] border-2 border-black px-2 py-0.5 shadow-[2px_2px_0_0_#000]">
          <span className="text-[8px] font-black text-white italic">LVL {cock.level ?? 0}</span>
        </div>
        {Boolean(cock.inBattle) && (
          <div className="absolute inset-0 bg-red-900/50 flex items-center justify-center rotate-12 z-10">
            <span className="bg-[var(--accent-red)] border-2 border-black px-3 py-1 text-[9px] sm:text-[10px] font-black italic text-white shadow-[4px_4px_0_0_#000] animate-pulse">
              IN BATTLE
            </span>
          </div>
        )}
      </div>

      <div className="space-y-3 flex-grow flex flex-col">
        <div className="flex justify-between items-center border-b-2 border-black pb-1.5">
          <CockNameLabel tokenId={cock.tokenId} className="text-[10px] font-black text-[var(--accent-gold)] tracking-tighter italic" />
          <span className="text-[8px] font-bold text-[var(--text-muted)]">
            ID {String(cock.tokenId).padStart(4, "0")}
          </span>
        </div>

        <div className="panel-inset p-2 space-y-1">
          <div className="flex justify-between items-center text-[9px]">
            <span className="text-[var(--text-muted)] uppercase font-black">LVL</span>
            <span className="text-white font-black">{cock.level ?? 0}</span>
          </div>
          <div className="flex justify-between items-center text-[9px]">
            <span className="text-[var(--text-muted)] uppercase font-black">LIFE BOND</span>
            <span className="text-[var(--accent-gold)] font-black">{parseFloat(formatEther(cock.lockedEth ?? 0n)).toFixed(4)} MNT</span>
          </div>
          <div className="flex justify-between items-center text-[9px]">
            <span className="text-[var(--text-muted)] uppercase font-black">STATUS</span>
            <span className={`chip-status ${statusClass}`}>{statusLabel}</span>
          </div>
          <div className="flex justify-between items-center text-[9px]">
            <span className="text-[var(--text-muted)] uppercase font-black">WINS</span>
            <span className="text-[var(--accent-gold)] font-black">{wins}</span>
          </div>
        </div>

        <div className="pt-1 mt-auto">
          <span className="block btn-retro w-full text-[9px] py-3 min-h-[44px] text-center group-hover:bg-[var(--accent-gold)] group-hover:text-black transition-colors">
            MANAGE THIS COCK →
          </span>
          <p className="text-[7px] text-[var(--text-muted)] uppercase italic text-center mt-1">
            Care, train, chat, fight. Winners earn {ECONOMICS.FIGHTER_REWARD_PCT_EACH}% of the pool.
          </p>
        </div>
      </div>
    </Link>
  );
}
