"use client";

/**
 * Lifts the mint-a-cock contract flow out of the legacy /mint page so the
 * new GameShell SceneMint can drive the same on-chain interaction with its
 * own scene-style UI. Returns the latest minted tokenId on success so the
 * caller can navigate (or just go back to coop with the new active cock).
 *
 * Cost math (mirrors the contract): the user picks a LOCK amount in MNT.
 * Total msg.value = lockAmount * 1.01 (the contract takes 1% as a fee and
 * locks the rest into the cock's lifetime bond). Minimum lock is 5 MNT.
 */
import { useEffect, useRef, useState } from "react";
import { useAccount, usePublicClient, useWriteContract, useWaitForTransactionReceipt, useSwitchChain } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { decodeEventLog, parseEther } from "viem";
import { CONTRACT_ADDRESSES } from "@/config/contracts";
import { NFT_READ_ABI } from "@/abis";

const NFT_MINT_ABI = [
  { type: "function", name: "mint", stateMutability: "payable", inputs: [{ name: "name", type: "string" }], outputs: [{ type: "uint256" }] },
] as const;

/** Validate that the name passes the contract's _isAlphanumeric check. */
export function isValidCockName(name: string): boolean {
  if (name.length < 1 || name.length > 32) return false;
  // Only A-Z, a-z, 0-9 - the contract reverts otherwise
  return /^[A-Za-z0-9]+$/.test(name);
}

/** Minimum total MNT (lock + 1% fee) the contract requires. */
export const MIN_TOTAL_MNT = "5.05";
/** Minimum lock-amount the user types (5.0 + 1% fee = 5.05 total). */
export const MIN_LOCK_MNT = "5";

export function useMintCock() {
  const queryClient = useQueryClient();
  const { address, isConnected, chainId: walletChainId } = useAccount();
  const { switchChain } = useSwitchChain();
  const publicClient = usePublicClient();

  const expectedChainId = CONTRACT_ADDRESSES.chainId;
  const isWrongChain = walletChainId !== undefined && walletChainId !== expectedChainId;

  const { writeContract, data: hash, isPending: isSigning, error: writeError, reset } = useWriteContract();
  const { isLoading: isWaiting, isSuccess: txSuccess, data: receipt } = useWaitForTransactionReceipt({ hash });
  const [mintedTokenId, setMintedTokenId] = useState<bigint | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const submittedRef = useRef(false);

  // After tx confirms: decode the CockMinted event for the new tokenId and
  // invalidate the owner-scan cache so the new cock shows up immediately.
  useEffect(() => {
    if (!txSuccess || !receipt || !address || submittedRef.current === false) return;
    submittedRef.current = false;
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
      setMintedTokenId(tokenId);
      queryClient.invalidateQueries({ queryKey: ["myTokenIds"] });
    }
  }, [txSuccess, receipt, address, queryClient]);

  const mint = (rawName: string, lockMnt: string) => {
    setValidationError(null);
    if (!isConnected) {
      setValidationError("Connect your wallet first");
      return;
    }
    if (isWrongChain) {
      switchChain?.({ chainId: expectedChainId });
      setValidationError("Switching chain - try again once your wallet is on Mantle.");
      return;
    }
    const name = rawName.trim();
    if (!isValidCockName(name)) {
      setValidationError(name.length === 0
        ? "Pick a name"
        : name.length > 32
          ? "Name max 32 characters"
          : "Name: letters and numbers only (no spaces / symbols)");
      return;
    }
    let lockedWei: bigint;
    try {
      lockedWei = parseEther(lockMnt);
    } catch {
      setValidationError("Invalid amount");
      return;
    }
    const valueWei = (lockedWei * 101n) / 100n;
    if (valueWei < parseEther(MIN_TOTAL_MNT)) {
      setValidationError(`Minimum ${MIN_LOCK_MNT} MNT locked (${MIN_TOTAL_MNT} total)`);
      return;
    }
    submittedRef.current = true;
    setMintedTokenId(null);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (writeContract as any)({
      address: CONTRACT_ADDRESSES.NFT,
      abi: NFT_MINT_ABI,
      functionName: "mint",
      args: [name],
      value: valueWei,
    });
  };

  const clearMinted = () => { setMintedTokenId(null); reset(); };

  return {
    mint,
    clearMinted,
    isSigning,
    isWaiting,
    isBusy: isSigning || isWaiting,
    isWrongChain,
    isConnected,
    validationError,
    txError: writeError ? writeError.message : null,
    mintedTokenId,
    txHash: hash,
    publicClient,
  };
}
