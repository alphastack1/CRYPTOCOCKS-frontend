/**
 * ABIs – single folder, imported where needed.
 * Update JSON files when contract interfaces change (re-run the extract script in scripts/).
 *
 * Use NFT_READ_ABI for readContract so viem never sees the full ABI's constructor
 * ('name' in constructor bug). Use BETTING_WRITE_ABI for writeContract (claimBet, placeBet)
 * for the same reason.
 */

import nftAbi from "./nft.json";
import arenaAbi from "./arena.json";
import bettingAbi from "./betting.json";
import careAbi from "./care.json";

export const CryptoCocksNFTABI = nftAbi as readonly unknown[];
export const CocksArenaABI = arenaAbi as readonly unknown[];
export const CocksBettingABI = bettingAbi as readonly unknown[];
export const CockCareABI = careAbi as readonly unknown[];
export { nftAbi, arenaAbi, bettingAbi, careAbi };

/** Minimal betting read ABI (for pendingWithdrawals). */
export const BETTING_READ_ABI = [
  { type: "function", name: "pendingWithdrawals", stateMutability: "view", inputs: [{ name: "user", type: "address" }], outputs: [{ type: "uint256" }] },
] as const;

/** Minimal betting ABI for writeContract (no constructor). Avoids viem 'name' in constructor bug. */
export const BETTING_WRITE_ABI = [
  { type: "function", name: "claimBet", stateMutability: "nonpayable", inputs: [{ name: "challengeId", type: "uint256" }], outputs: [] },
  { type: "function", name: "placeBet", stateMutability: "payable", inputs: [{ name: "challengeId", type: "uint256" }, { name: "outcome", type: "uint8" }, { name: "referrer", type: "address" }], outputs: [] },
  { type: "function", name: "withdraw", stateMutability: "nonpayable", inputs: [], outputs: [] },
] as const;

/** Minimal NFT ABI for readContract and decodeEventLog (no constructor). Use everywhere instead of full CryptoCocksNFTABI to avoid viem 'name' in constructor bug. */
export const NFT_READ_ABI = [
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ name: "owner", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "ownerOf", stateMutability: "view", inputs: [{ name: "tokenId", type: "uint256" }], outputs: [{ type: "address" }] },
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
  { type: "function", name: "cockNames", stateMutability: "view", inputs: [{ name: "tokenId", type: "uint256" }], outputs: [{ type: "string" }] },
  { type: "function", name: "tokenURI", stateMutability: "view", inputs: [{ name: "tokenId", type: "uint256" }], outputs: [{ type: "string" }] },
  { type: "function", name: "getLockedEth", stateMutability: "view", inputs: [{ name: "tokenId", type: "uint256" }], outputs: [{ type: "uint256" }] },
  // moveHistory(tokenId, index) public mapping(uint256 => MoveRecord[]) - auto-generated array getter.
  {
    type: "function",
    name: "moveHistory",
    stateMutability: "view",
    inputs: [
      { name: "tokenId", type: "uint256" },
      { name: "index", type: "uint256" },
    ],
    outputs: [
      { name: "challengeId", type: "uint256" },
      { name: "move", type: "uint32" },
      { name: "won", type: "bool" },
    ],
  },
  // ERC-8004 Identity surface
  { type: "function", name: "alignment", stateMutability: "view", inputs: [{ name: "tokenId", type: "uint256" }], outputs: [{ type: "uint8" }] },
  {
    type: "function",
    name: "getAlignment",
    stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [
      { name: "packed", type: "uint8" },
      { name: "lawChaos", type: "uint8" },
      { name: "goodEvil", type: "uint8" },
    ],
  },
  { type: "function", name: "getAgentWallet", stateMutability: "view", inputs: [{ name: "agentId", type: "uint256" }], outputs: [{ type: "address" }] },
  { type: "function", name: "agentURIOverride", stateMutability: "view", inputs: [{ name: "agentId", type: "uint256" }], outputs: [{ type: "string" }] },
  {
    type: "event",
    name: "CockMinted",
    inputs: [
      { name: "tokenId", type: "uint256", indexed: true },
      { name: "owner", type: "address", indexed: true },
      { name: "lockedEth", type: "uint256", indexed: false },
      { name: "seed", type: "string", indexed: false },
    ],
  },
  {
    type: "event",
    name: "Registered",
    inputs: [
      { name: "agentId", type: "uint256", indexed: true },
      { name: "agentURI", type: "string", indexed: false },
      { name: "owner", type: "address", indexed: true },
    ],
  },
  {
    type: "event",
    name: "AlignmentAssigned",
    inputs: [
      { name: "tokenId", type: "uint256", indexed: true },
      { name: "alignment", type: "uint8", indexed: false },
    ],
  },
] as const;

/** Minimal CockCare ABI for read + care actions. */
export const CARE_READ_ABI = [
  { type: "function", name: "careFee", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  {
    type: "function",
    name: "careData",
    stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [
      { name: "lastFeedDay", type: "uint40" },
      { name: "lastGroomDay", type: "uint40" },
      { name: "lastTrainDay", type: "uint40" },
      { name: "lastInteraction", type: "uint40" },
      { name: "streak", type: "uint16" },
      { name: "lastStreakDay", type: "uint40" },
      { name: "rpsCounter", type: "uint64" },
    ],
  },
  {
    type: "function",
    name: "getEffectiveStats",
    stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [
      { name: "mood", type: "uint8" },
      { name: "energy", type: "uint8" },
      { name: "grit", type: "uint8" },
    ],
  },
] as const;

export const CARE_WRITE_ABI = [
  {
    type: "function",
    name: "care",
    stateMutability: "payable",
    inputs: [
      { name: "tokenId", type: "uint256" },
      { name: "action", type: "uint8" },
      { name: "rpsChoice", type: "uint8" },
    ],
    outputs: [],
  },
] as const;
