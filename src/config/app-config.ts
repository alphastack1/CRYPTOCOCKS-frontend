/**
 * Central app configuration – tunable variables in one place.
 *
 * Use this file to adjust timing, limits, and UI constants across the frontend.
 * Keep it well-documented so changes are easy and consistent.
 */

// ─── Data loading (React Query / blockchain as single source of truth) ───
/** How long fetched data is considered fresh (ms). After this, next access may refetch. */
export const STALE_TIME_MS = 30_000;
/** How often to refetch in the background (ms). Keeps arena/odds/leaderboard fresh. */
export const REFETCH_INTERVAL_MS = 30_000;

/** React Query: retries for RPC-heavy queries (token IDs, cocks data) so transient 429/CORS can recover. */
export const QUERY_RETRY_COUNT = 3;
/** Delay between retries (ms). Exponential backoff: 1s, 2s, 4s. */
export const QUERY_RETRY_DELAY_MS = 1000;

// ─── Scan limits (no on-chain enumeration; we scan by id) ───
/** Max challenge id to scan when loading arena challenges (0..MAX_CHALLENGE_ID). */
export const MAX_CHALLENGE_ID = 50;
/** Max token id to scan when loading user's NFTs (0..MAX_TOKEN_ID). */
export const MAX_TOKEN_ID = 1000;

// ─── UI / UX ───
/** How long non-loading toasts stay visible before auto-dismiss (ms). */
export const TOAST_DURATION_MS = 5_000;

// ─── Network awareness (testnet ↔ mainnet via /contracts.json "active" key) ───
import { NETWORK_META } from "./contracts";

/** Known chain metadata - add new chains here as needed. */
const CHAIN_META: Record<number, { name: string; explorer: string; isTestnet: boolean; nativeSymbol: string; faucetUrl?: string }> = {
  5003: { name: "Mantle Sepolia", explorer: "https://sepolia.mantlescan.xyz", isTestnet: true,  nativeSymbol: "MNT", faucetUrl: "https://faucet.sepolia.mantle.xyz" },
  5000: { name: "Mantle",         explorer: "https://mantlescan.xyz",         isTestnet: false, nativeSymbol: "MNT" },
};
const _meta = CHAIN_META[NETWORK_META.chainId] ?? CHAIN_META[5003];

/** Human-readable network name for UI (e.g. "Mantle Sepolia", "Mantle"). */
export const NETWORK_NAME = NETWORK_META.name || _meta.name;
/** Whether the current target chain is a testnet. Controls faucet visibility, labels, etc. */
export const IS_TESTNET = _meta.isTestnet;
/** Base URL for block explorer. Use with /tx/<hash>, /address/<addr>, etc. */
export const EXPLORER_BASE_URL = NETWORK_META.explorer || _meta.explorer;
/** Native token symbol shown next to amounts (e.g. "MNT", "ETH"). */
export const NATIVE_SYMBOL = _meta.nativeSymbol;
/** Faucet URL for testnet onboarding (undefined on mainnet). */
export const FAUCET_URL: string | undefined = _meta.faucetUrl;
