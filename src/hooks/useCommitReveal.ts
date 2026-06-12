"use client";

import { useCallback } from "react";
import { useAccount } from "wagmi";
import { keccak256, encodePacked } from "viem";

const STORAGE_PREFIX = "cryptococks_commit_";

function storageKey(challengeId: number, address: string): string {
  return `${STORAGE_PREFIX}${challengeId}_${address.toLowerCase()}`;
}

/**
 * Generate a cryptographically random 32-byte salt.
 */
function generateSalt(): `0x${string}` {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return `0x${Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")}` as `0x${string}`;
}

/**
 * Compute the keccak256 commitment: keccak256(abi.encodePacked(uint32 moves, bytes32 salt))
 */
function computeCommitment(encodedMoves: number, salt: `0x${string}`): `0x${string}` {
  const u32 = encodedMoves >>> 0;
  return keccak256(encodePacked(["uint32", "bytes32"], [u32, salt]));
}

export type StoredCommit = {
  challengeId: number;
  cockId: number;
  moves: number;
  salt: `0x${string}`;
  timestamp: number;
};

/**
 * Hook for commit-reveal battle moves.
 *
 * Replaces useFhe - all cryptography is done locally (keccak256 commitment).
 * The salt is stored in localStorage as a backup for manual reveal if the bot fails.
 */
export function useCommitReveal() {
  const { address } = useAccount();

  /**
   * Prepare a commitment for setReady.
   * Returns { commitment, salt } - caller sends commitment on-chain, then POSTs moves+salt to bot.
   */
  const prepareCommit = useCallback(
    (challengeId: number, cockId: number, encodedMoves: number): { commitment: `0x${string}`; salt: `0x${string}` } => {
      if (!address) throw new Error("Wallet not connected");

      const salt = generateSalt();
      const commitment = computeCommitment(encodedMoves, salt);

      // Store in localStorage as backup
      const stored: StoredCommit = {
        challengeId,
        cockId,
        moves: encodedMoves,
        salt,
        timestamp: Date.now(),
      };
      try {
        localStorage.setItem(storageKey(challengeId, address), JSON.stringify(stored));
      } catch {
        // Storage full or unavailable - continue without backup
        console.warn("[CRYPTOCOCKS] Could not save commit to localStorage");
      }

      return { commitment, salt };
    },
    [address]
  );

  /**
   * Retrieve stored salt for a challenge (for manual reveal fallback).
   */
  const getStoredCommit = useCallback(
    (challengeId: number): StoredCommit | null => {
      if (!address) return null;
      try {
        const raw = localStorage.getItem(storageKey(challengeId, address));
        if (!raw) return null;
        return JSON.parse(raw) as StoredCommit;
      } catch {
        return null;
      }
    },
    [address]
  );

  /**
   * Clear stored commit after successful reveal.
   */
  const clearStoredCommit = useCallback(
    (challengeId: number) => {
      if (!address) return;
      try {
        localStorage.removeItem(storageKey(challengeId, address));
      } catch {
        // Ignore
      }
    },
    [address]
  );

  return { prepareCommit, getStoredCommit, clearStoredCommit };
}
