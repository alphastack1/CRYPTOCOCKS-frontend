/**
 * Shared helper: read deployed contract addresses + chain config from
 * /contracts.json. Exposes a viem-compatible Chain object so functions
 * don't have to redefine chain config each time.
 *
 * IMPORTANT: use a STATIC import for contracts.json so Netlify's esbuild
 * bundler can trace it and include the file in the function bundle. The
 * previous createRequire() approach worked locally but the JSON wasn't
 * bundled in production → "Cannot find module '../../contracts.json'".
 */

import { defineChain } from "viem";
// Bare import — esbuild (Netlify's function bundler) inlines the JSON as a
// JS object at build time, same pattern as chat-with-cock importing
// chat-fallbacks.json. No "assert"/"with" attribute needed in that flow.
import data from "../../contracts.json";

const active = Number(data.active);
const net = data[String(active)];
if (!net) throw new Error(`[contracts.json] no entry for active chainId ${active}`);

/**
 * @param {"treasury"|"traits"|"metadata"|"nft"|"arena"|"betting"|"care"} key
 * @returns {string}
 */
export function addr(key) {
  const v = net.addresses?.[key];
  if (!v || !String(v).startsWith("0x")) {
    throw new Error(
      `[contracts.json] missing address for "${key}" on chain ${active}. ` +
        `Update contracts.json after your deploy.`
    );
  }
  return v;
}

export const CHAIN_ID = active;
export const NETWORK = net.network;
export const EXPLORER = net.explorer;
export const RPC = net.rpc;

/** viem Chain object derived from contracts.json — chain-aware for any flip. */
export const chain = defineChain({
  id: active,
  name: net.network,
  nativeCurrency: { name: "Mantle", symbol: "MNT", decimals: 18 },
  rpcUrls: { default: { http: [net.rpc] } },
  blockExplorers: { default: { name: "Explorer", url: net.explorer } },
  testnet: active === 5003,
});
