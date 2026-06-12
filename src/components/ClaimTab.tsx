"use client";

import { useState } from "react";
import { HintButton } from "@/components/HintButton";
import type { ChallengeData } from "@/hooks/useChallenges";

interface ClaimTabProps {
  canViewRewards: boolean;
  pendingWithdrawalsEth: string;
  hasPendingWithdrawals: boolean;
  completedList: ChallengeData[];
  onWithdraw: () => void;
  onClaimBet: (challengeId: number) => void;
  isWritePending: boolean;
  isTxWaiting: boolean;
  demoMode: boolean;
}

export function ClaimTab({
  canViewRewards,
  pendingWithdrawalsEth,
  hasPendingWithdrawals,
  completedList,
  onWithdraw,
  onClaimBet,
  isWritePending,
  isTxWaiting,
  demoMode,
}: ClaimTabProps) {
  const [claimingAll, setClaimingAll] = useState(false);

  const handleClaimAll = async () => {
    if (completedList.length === 0 || isWritePending || isTxWaiting || demoMode) return;
    setClaimingAll(true);
    for (const c of completedList.slice(0, 15)) {
      onClaimBet(c.challengeId);
      // Small delay between calls to avoid nonce conflicts
      await new Promise((r) => setTimeout(r, 500));
    }
    // After claiming all bets, trigger withdraw
    setTimeout(() => {
      onWithdraw();
      setClaimingAll(false);
    }, 1000);
  };

  return (
    <section className="panel-bevel p-5 sm:p-7 bg-[var(--bg-panel)]">
      <div className="mb-4">
        <p className="text-[8px] text-[var(--text-muted)] uppercase tracking-[0.35em]">Winnings</p>
        <h2 className="text-lg sm:text-xl font-black text-[var(--accent-gold)] uppercase italic tracking-tighter">TREASURY</h2>
      </div>
      {!canViewRewards ? (
        <p className="text-[10px] text-[var(--text-muted)] uppercase italic">Connect wallet to view your rewards.</p>
      ) : (
        <div className="space-y-6">
          <div className="panel-inset p-4 border-2 border-[var(--accent-gold)]">
            <div className="flex items-center gap-2 mb-1">
              <p className="text-[8px] font-black text-[var(--text-muted)] uppercase">READY TO WITHDRAW</p>
              <HintButton title="Total MNT you can withdraw now. Claim bets below to add to this balance. Fighter rewards are sent automatically." />
            </div>
            <p className="text-xl font-black text-[var(--accent-gold)]">{pendingWithdrawalsEth} MNT</p>
            <p className="text-[8px] text-[var(--text-muted)] mt-2 uppercase">Your winnings from bets. Fighter rewards are sent automatically.</p>
            <div className="flex flex-wrap gap-2 mt-3">
              <button
                type="button"
                onClick={onWithdraw}
                disabled={!hasPendingWithdrawals || isWritePending || isTxWaiting || demoMode}
                className="min-h-[44px] btn-retro bg-[var(--accent-gold)] text-black text-[10px] font-black px-4 py-3 disabled:opacity-50"
              >
                WITHDRAW
              </button>
              {completedList.length > 0 && (
                <button
                  type="button"
                  onClick={handleClaimAll}
                  disabled={isWritePending || isTxWaiting || demoMode || claimingAll}
                  className="min-h-[44px] btn-retro text-[10px] font-black px-4 py-3 disabled:opacity-50"
                >
                  {claimingAll ? "CLAIMING..." : "CLAIM ALL & WITHDRAW"}
                </button>
              )}
            </div>
          </div>
          <div>
            <p className="text-[10px] font-black text-[var(--text-secondary)] uppercase mb-2">CLAIMABLE BETS</p>
            {completedList.length === 0 ? (
              <p className="text-[10px] text-[var(--text-muted)] uppercase italic">No completed battles yet.</p>
            ) : (
              <div className="space-y-3">
                {completedList.slice(0, 15).map((c) => (
                  <div key={c.challengeId} className="bg-black p-3 border-2 border-black flex justify-between items-center flex-wrap gap-2">
                    <span className="text-[10px] font-black text-white">BATTLE #{c.challengeId}</span>
                    <button
                      onClick={() => onClaimBet(c.challengeId)}
                      disabled={isWritePending || isTxWaiting || demoMode}
                      className="min-h-[44px] bg-[var(--accent-gold)] text-black text-[10px] font-black px-4 py-2 border-2 border-black hover:opacity-90 disabled:opacity-50 shrink-0"
                    >
                      CLAIM BET
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
