"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useAccount, useSwitchChain, useWriteContract, useWaitForTransactionReceipt, usePublicClient } from "wagmi";
import { parseEther, formatEther, decodeEventLog } from "viem";
import { CONTRACT_ADDRESSES } from "@/config/contracts";
import { NETWORK_NAME } from "@/config/app-config";
import { NFT_READ_ABI } from "@/abis";
import { useToast } from "@/components/ToastProvider";
import { HintButton } from "@/components/HintButton";
import { friendlyError } from "@/lib/friendly-error";

/** Mint-only ABI: name = seed for art. */
const NFT_MINT_ABI = [
  {
    type: "function",
    name: "mint",
    stateMutability: "payable",
    inputs: [{ name: "name", type: "string" }],
    outputs: [{ type: "uint256" }],
  },
] as const;

const LOG = (msg: string, data?: Record<string, unknown>) => {
  if (typeof window === "undefined") return;
  const payload = data ? ` ${JSON.stringify(data)}` : "";
  console.log(`[CRYPTOCOCKS] ${msg}${payload}`);
};

const EXPECTED_CHAIN_NAME = NETWORK_NAME;

export function MintCock() {
  const router = useRouter();
  useEffect(() => {
    if (typeof window === "undefined") return;
    LOG("MintCock mounted", { nft: CONTRACT_ADDRESSES.NFT, chainId: CONTRACT_ADDRESSES.chainId });
  }, []);
  const queryClient = useQueryClient();
  const { address, isConnected, chainId: walletChainId } = useAccount();
  const { switchChain, isPending: isSwitchingChain } = useSwitchChain();
  const publicClient = usePublicClient();
  const { toast, removeToast } = useToast();
  const [seed, setSeed] = useState("");
  // Default to slightly above the 5 MNT minimum locked bond so the form is valid out of the box.
  const [mintAmount, setMintAmount] = useState("5");
  const [error, setError] = useState<string | null>(null);

  const expectedChainId = CONTRACT_ADDRESSES.chainId;
  const isWrongChain = walletChainId !== undefined && walletChainId !== expectedChainId;
  const chainIdRef = useRef(walletChainId);
  chainIdRef.current = walletChainId;

  const { writeContract, data: hash, isPending: isMinting, error: writeError } = useWriteContract();
  const { isLoading: isWaiting, isSuccess: txSuccess, data: receipt } = useWaitForTransactionReceipt({ hash });
  const loadingToastIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (writeError) {
      if (loadingToastIdRef.current) {
        removeToast(loadingToastIdRef.current);
        loadingToastIdRef.current = null;
      }
      const short = friendlyError(writeError.message);
      setError(short);
      toast(short, "error");
      LOG("Mint tx error", { message: writeError.message });
    } else {
      setError(null);
    }
  }, [writeError, toast, removeToast]);

  useEffect(() => {
    if (isMinting) {
      if (loadingToastIdRef.current) removeToast(loadingToastIdRef.current);
      loadingToastIdRef.current = toast("Signing…", "loading");
    }
  }, [isMinting, toast, removeToast]);

  useEffect(() => {
    if (isWaiting) {
      if (loadingToastIdRef.current) removeToast(loadingToastIdRef.current);
      loadingToastIdRef.current = toast("Hatching…", "loading");
    }
  }, [isWaiting, toast, removeToast]);

  // Post-mint: clear loading toast, then decode the minted tokenId from logs
  // and route the user to their cock's hub page so they meet it for the first time.
  // CRITICAL: the redirect must NOT be gated on any RPC read - if a flaky public
  // endpoint blocks a verify-read (CORS, 429, timeout), the user would otherwise
  // be stuck on the mint page with a vanished toast. The tokenId from the event
  // log is sufficient proof the mint succeeded; the verify-read is debug-only.
  useEffect(() => {
    if (!txSuccess || !receipt || !address) return;
    if (loadingToastIdRef.current) {
      removeToast(loadingToastIdRef.current);
      loadingToastIdRef.current = null;
    }
    queryClient.invalidateQueries({ queryKey: ["myTokenIds"] });

    // Decode the tokenId from the CockMinted event log (synchronous, no RPC).
    let tokenId: bigint | null = null;
    for (const log of receipt.logs) {
      if (log.address?.toLowerCase() !== CONTRACT_ADDRESSES.NFT.toLowerCase()) continue;
      try {
        const d = decodeEventLog({ abi: NFT_READ_ABI, data: log.data, topics: log.topics });
        if (d.eventName === "CockMinted" && "tokenId" in d.args) {
          tokenId = (d.args as { tokenId: bigint }).tokenId;
          break;
        }
      } catch { /* not this log */ }
    }

    if (tokenId !== null) {
      toast("Cock hatched - meet your fighter.", "success");
      setTimeout(() => router.push(`/cock/${String(tokenId)}`), 800);
      // Best-effort verify read for debug telemetry. Failure is non-fatal.
      if (publicClient) {
        publicClient
          .readContract({ address: CONTRACT_ADDRESSES.NFT, abi: NFT_READ_ABI, functionName: "cocks", args: [tokenId] })
          .then((c) => {
            const locked = (c as unknown as { lockedEth?: bigint }).lockedEth
              ?? (Array.isArray(c) ? (c as bigint[])[0] : undefined);
            LOG("Mint verified on-chain", { tokenId: String(tokenId), lockedEth: locked ? formatEther(locked) : "unknown" });
          })
          .catch((e) => LOG("Mint verify read failed (non-fatal)", { error: e instanceof Error ? e.message : String(e) }));
      }
    } else {
      // Couldn't decode tokenId (shouldn't happen but defend) -- fall back to The Club.
      toast("Cock hatched.", "success");
      setTimeout(() => router.push("/club"), 800);
    }
  }, [txSuccess, receipt, address]);

  const handleMint = async () => {
    LOG("Mint clicked", { seedLength: seed?.length });
    if (!seed?.trim?.()) {
      toast("Enter a name (seed for your cock)", "error");
      return;
    }
    if (isWrongChain) {
      setError(null);
      toast(`Switch to ${EXPECTED_CHAIN_NAME} in your wallet, then try again.`, "info");
      switchChain?.({ chainId: expectedChainId });
      return;
    }
    setError(null);

    const lockedWei = parseEther(mintAmount);
    const valueWei = (lockedWei * 101n) / 100n;
    if (valueWei < parseEther("5.05")) {
      toast("Minimum 5 MNT locked + 1% fee (= 5.05 MNT total)", "error");
      return;
    }
    LOG("MNT mint", { value: formatEther(valueWei) });
    (writeContract as any)({
      address: CONTRACT_ADDRESSES.NFT,
      abi: NFT_MINT_ABI,
      functionName: "mint",
      args: [seed.trim()],
      value: valueWei,
    });
  };

  if (!isConnected) {
    return (
      <div className="max-w-2xl mx-auto space-y-6 px-4">
        <div className="panel-bevel p-6 sm:p-8 text-center corner-deco">
          <h2 className="header-arcade italic text-xl sm:text-2xl text-[var(--accent-gold)] mb-4 title-glow">HATCH YOUR FIGHTER</h2>
          <div className="panel-inset p-6 mb-6 inline-block">
            <div className="w-32 h-32 sm:w-40 sm:h-40 border-4 border-[var(--accent-gold)] bg-black flex items-center justify-center mx-auto overflow-hidden stripe-pattern">
              <span className="text-5xl sm:text-6xl opacity-30 animate-pulse">?</span>
            </div>
          </div>
          <p className="text-[10px] uppercase tracking-widest text-[var(--accent-gold)] animate-pulse mb-4">
            INSERT COIN TO BEGIN
          </p>
          <p className="text-[8px] uppercase text-[var(--text-muted)] max-w-md mx-auto leading-relaxed">
            Connect your wallet to hatch a cock. Lock MNT into its life - more locked, bigger bounty if it wins, bigger loss if it burns.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="panel-inset p-3 text-center">
            <p className="text-[8px] font-black text-[var(--accent-gold)] mb-1">LIFE BOND</p>
            <p className="text-[10px] font-black text-white">&ge; 5 MNT locked</p>
          </div>
          <div className="panel-inset p-3 text-center">
            <p className="text-[8px] font-black text-[var(--accent-blue)] mb-1">ART</p>
            <p className="text-[10px] font-black text-white">ON-CHAIN SVG</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom duration-500 px-4 sm:px-0">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 sm:gap-12 items-start">
      <div className="space-y-6 sm:space-y-8">
        <div className="panel-retro p-4 sm:p-8">
          <div className="mb-6 sm:mb-8">
            <h2 className="text-xl font-black uppercase italic tracking-tighter text-[var(--accent-red)]">NAME YOUR COCK</h2>
          </div>
          <div>
            <label className="inline-flex items-center gap-2 text-[8px] font-black uppercase tracking-[0.2em] mb-2 text-[var(--text-secondary)]">
              NAME (SEED FOR ART)
              <HintButton title="The name is the seed for your cock's on-chain pixel art. 1–32 chars, alphanumeric." />
            </label>
            <input
              type="text"
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              placeholder="e.g. Warrior"
              data-testid="mint-seed"
              className="w-full min-h-[44px] bg-[#000] border-4 border-black p-4 text-[10px] font-black focus:border-[var(--accent-gold)] outline-none placeholder:opacity-20"
            />
            <p className="mt-2 text-[8px] text-[var(--text-muted)] uppercase italic">Alphanumeric, 1–32 chars. Used as the seed for your cock&apos;s on-chain art.</p>
          </div>
        </div>

        {/* Step 2: MNT Amount */}
        <div className="panel-retro p-4 sm:p-8">
          <div className="mb-6 sm:mb-8">
            <h2 className="text-xl font-black uppercase italic tracking-tighter text-[var(--accent-gold)]">LOCK MNT - THE LIFE BOND</h2>
          </div>

          <div>
            <label className="inline-flex items-center gap-2 text-[8px] font-black uppercase tracking-[0.2em] mb-2 text-[var(--text-secondary)]">
              LIFE BOND (MIN 5 MNT)
              <HintButton title="MNT bonded to your cock. Win the arena - pull more out. Lose - your cock burns and the locked MNT is gone forever. +1% mint fee on top." />
            </label>
            <div className="flex gap-2 min-w-0">
              <input
                type="number"
                step="1"
                min="5"
                value={mintAmount}
                onChange={(e) => setMintAmount(e.target.value)}
                data-testid="mint-amount"
                className="min-h-[44px] min-w-0 flex-1 w-24 bg-[#000] border-4 border-black p-4 text-[10px] font-black focus:border-[var(--accent-gold)] outline-none box-border"
              />
              <div className="shrink-0 bg-[var(--bg-light)] border-4 border-black px-4 flex items-center font-black text-[10px]">MNT</div>
            </div>
            <p className="mt-2 text-[8px] text-[var(--text-muted)] uppercase italic">+1% mint fee on top. Winner takes the loser&apos;s life bond. Losers burn forever.</p>
          </div>
        </div>
      </div>

      {/* Checkout summary -- art is keccak(name, tokenId, sender, chainId) so
          we can't preview pre-mint. Just show the deal terms + hatch button. */}
      <div className="sticky top-4 sm:top-8 space-y-6">
        <div className="panel-retro p-4 sm:p-6 bg-[var(--bg-panel)] flex flex-col gap-3">
          <p className="text-[8px] uppercase tracking-[0.4em] text-[var(--text-muted)]">Summary</p>

          {seed?.trim() && (
            <div className="panel-inset p-3 flex justify-between items-center text-[10px] font-black">
              <span className="text-[var(--text-secondary)] uppercase">NAME</span>
              <span className="text-[var(--accent-gold)] truncate ml-2 max-w-[60%]">{seed.trim().slice(0, 24)}{seed.trim().length > 24 ? "\u2026" : ""}</span>
            </div>
          )}

          <div className="flex justify-between items-center text-[10px] font-black">
            <span className="text-[var(--text-secondary)] uppercase">LIFE BOND</span>
            <span className="text-[var(--accent-gold)]">{mintAmount} MNT</span>
          </div>
          <div className="flex justify-between items-center text-[10px] font-black border-b-2 border-black pb-3">
            <span className="text-[var(--text-secondary)] uppercase">TOTAL (+1% FEE)</span>
            <span className="text-[var(--accent-red)]">
              {mintAmount ? (parseFloat(mintAmount) * 1.01).toFixed(4) : "0.0000"} MNT
            </span>
          </div>

          {error && (
            <div className="bg-[var(--accent-red)] p-3 border-2 border-black text-[10px] font-black leading-snug text-white uppercase">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleMint}
            disabled={isMinting || isWaiting || isSwitchingChain || !seed?.trim?.()}
            data-testid="mint-submit"
            className="btn-retro w-full min-h-[48px] py-4 text-sm tracking-tighter italic"
            style={{ backgroundColor: "var(--accent-red)" }}
          >
            {isSwitchingChain ? "SWITCHING\u2026"
              : isMinting ? "SIGN IN WALLET"
              : isWaiting ? "HATCHING\u2026"
              : "HATCH"}
          </button>

          <p className="text-[7px] text-[var(--text-muted)] uppercase italic text-center">
            Art generates on chain at hatch (revealed after tx confirms).
          </p>
          <p className="text-[7px] text-[var(--text-muted)] uppercase italic text-center">
            Cocks that lose in the arena burn on chain. Forever.
          </p>
        </div>
      </div>
      </div>
    </div>
  );
}
