"use client";

import { useState, useEffect } from "react";
import { useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther } from "viem";
import { CONTRACT_ADDRESSES, ECONOMICS } from "@/config/contracts";
import { NETWORK_NAME } from "@/config/app-config";
import { BETTING_WRITE_ABI } from "@/abis";
import { useOdds } from "@/hooks/useOdds";
import { useToast } from "@/components/ToastProvider";
import { HintButton } from "@/components/HintButton";
import { ShareToX } from "@/components/ShareToX";
import { friendlyError } from "@/lib/friendly-error";
import { CockNameLabel } from "@/components/CockNameLabel";

interface BettingPanelProps {
  challengeId: number;
  cock1Id: bigint;
  cock2Id: bigint;
  /** When true, show pool and odds only; hide bet form. Use when wallet not connected. */
  readOnly?: boolean;
  /**
   * Referrer wallet address for referral rewards. Defaults to zero address.
   *
   * REFERRAL FLOW:
   * - ShareToX appends ?ref=<walletAddress> to shared battle URLs
   * - page.tsx reads searchParams.ref and passes to BattleDetailContent → BettingPanel
   * - placeBet(challengeId, outcome, referrer) stores bettorReferrer[bettor] = referrer on first bet
   * - On payout, referrer receives 5% (500 BPS) of the bettor's winnings
   * - The contract uses WALLET ADDRESSES (not bet IDs) for the referral system
   */
  referrer?: string;
}

export function BettingPanel({ challengeId, cock1Id, cock2Id, readOnly = false, referrer }: BettingPanelProps) {
  // Default to the new MIN_BET (0.5 MNT) so the form is valid on first paint.
  const [amount, setAmount] = useState("1");
  const { data: odds, isLoading } = useOdds(challengeId);
  const { writeContract, data: hash, isPending: isBetting, error: writeError } = useWriteContract();
  const { isLoading: isWaiting, isSuccess: txSuccess } = useWaitForTransactionReceipt({ hash });
  const { toast } = useToast();

  useEffect(() => {
    if (writeError) {
      toast(friendlyError(writeError.message), "error");
    }
  }, [writeError, toast]);

  useEffect(() => {
    if (isBetting) {
      toast("Signing bet transaction...", "loading");
    }
  }, [isBetting, toast]);

  useEffect(() => {
    if (isWaiting) {
      toast("Placing bet on-chain...", "loading");
    }
  }, [isWaiting, toast]);

  useEffect(() => {
    if (txSuccess) {
      toast("Bet placed successfully!", "success");
    }
  }, [txSuccess, toast]);

  const handleBet = (outcome: number) => {
    if (typeof window !== "undefined") console.log("[CRYPTOCOCKS] BettingPanel placeBet", { challengeId, outcome, amount, betting: CONTRACT_ADDRESSES.BETTING });
    writeContract({
      address: CONTRACT_ADDRESSES.BETTING,
      abi: BETTING_WRITE_ABI as unknown as readonly unknown[],
      functionName: "placeBet",
      args: [BigInt(challengeId), outcome, referrer || "0x0000000000000000000000000000000000000000"],
      value: parseEther(amount),
    } as unknown as Parameters<typeof writeContract>[0]);
  };

  // Expected payout calculation
  const parsedAmount = parseFloat(amount) || 0;
  const payout1 = odds ? (parsedAmount * Number(odds.oddsFor1) / 100).toFixed(4) : " - ";
  const payout2 = odds ? (parsedAmount * Number(odds.oddsFor2) / 100).toFixed(4) : " - ";

  return (
    <div className="mt-4 p-4 bg-[#0a0a0a] border-4 border-black shadow-[inset_0_0_0_2px_#3a3a3a,6px_6px_0_0_#000] space-y-4">
      <div className="flex justify-between items-center flex-wrap gap-2">
        <h3 className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-[var(--text-secondary)]">
          {readOnly ? "Betting pool" : "Place your bets"}
          <HintButton title={`Winners share the pool. Fighters get ${ECONOMICS.FIGHTER_REWARD_PCT_EACH}% each. ${ECONOMICS.BETTING_POOL_FEE_PCT}% fee.`} />
        </h3>
        <div className="text-right">
          <p className="text-[10px] uppercase text-[var(--text-secondary)]">Total Pool</p>
          <p className="text-sm font-black text-[var(--accent-gold)]">{odds ? parseFloat(formatEther(odds.totalPool)).toFixed(4) : "0"} MNT</p>
        </div>
      </div>
      {!readOnly && (
        <p className="text-[9px] uppercase text-[var(--text-muted)] tracking-widest">
          <ShareToX text={`Betting on CryptoCocks battle #${challengeId} on ${NETWORK_NAME}.`}>Share this match to X</ShareToX>
        </p>
      )}

      {/* Bet amount - ABOVE buttons so flow is: set amount → pick side */}
      {!readOnly && (
        <div className="flex items-center gap-2">
          <input
            type="number"
            step="0.5"
            min="0.5"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="flex-1 bg-black border-4 border-black px-3 py-2 text-sm focus:border-[var(--accent-gold)] outline-none font-black min-h-[44px]"
          />
          <span className="bg-[var(--bg-light)] border-4 border-black px-3 py-2 text-xs font-bold text-[var(--text-secondary)] uppercase">MNT</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <CockNameLabel tokenId={cock1Id} className="text-[10px] uppercase font-bold text-[var(--text-secondary)]" />
          <p className="text-lg font-black text-[var(--accent-gold)]">{odds ? (Number(odds.oddsFor1) / 100).toFixed(2) : "1.00"}x</p>
          {!readOnly && (
            <>
              <p className="text-[8px] text-[var(--accent-gold)] font-black uppercase">Win ~{payout1} MNT</p>
              <button
                onClick={() => handleBet(1)}
                disabled={isBetting || isWaiting}
                className="w-full min-h-[44px] py-2 bg-[var(--bg-light)] hover:bg-[var(--accent-gold)] hover:text-black border-2 border-black font-bold text-xs uppercase transition-colors disabled:opacity-50"
              >
                BET ON <CockNameLabel tokenId={cock1Id} nameOnly />
              </button>
            </>
          )}
        </div>
        <div className="space-y-1 text-right">
          <CockNameLabel tokenId={cock2Id} className="text-[10px] uppercase font-bold text-[var(--text-secondary)]" />
          <p className="text-lg font-black text-[var(--accent-gold)]">{odds ? (Number(odds.oddsFor2) / 100).toFixed(2) : "1.00"}x</p>
          {!readOnly && (
            <>
              <p className="text-[8px] text-[var(--accent-gold)] font-black uppercase">Win ~{payout2} MNT</p>
              <button
                onClick={() => handleBet(2)}
                disabled={isBetting || isWaiting}
                className="w-full min-h-[44px] py-2 bg-[var(--bg-light)] hover:bg-[var(--accent-gold)] hover:text-black border-2 border-black font-bold text-xs uppercase transition-colors disabled:opacity-50"
              >
                BET ON <CockNameLabel tokenId={cock2Id} nameOnly />
              </button>
            </>
          )}
        </div>
      </div>

      {readOnly && (
        <p className="text-[10px] uppercase text-[var(--text-muted)] italic">Connect wallet to place a bet</p>
      )}
    </div>
  );
}
