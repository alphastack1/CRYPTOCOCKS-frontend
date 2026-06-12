import { http, createConfig, fallback } from "wagmi";
import { defineChain } from "viem";
import { injected } from "wagmi/connectors";
/** Single source for cycling RPC URLs (load balance + fallback on failure). */
import rpcConfig from "./rpc-config.json";
import contractsData from "../../contracts.json";

/** rpcConfig also contains string-valued `_comment_*` keys for documentation. */
type RpcConfig = Record<string, unknown>;

// Note: we used to shuffle the RPC pool for load-balancing, but with
// `rank: true` on the fallback transport viem already measures latency
// continuously and routes traffic to the fastest healthy URL. Shuffling
// on top of rank meant the FIRST few calls (before rank could measure)
// could land on a slow/dead RPC, causing 3-5s delays during the boot
// window. Now we use the deterministic order from rpc-config.json (best
// known endpoint first) and let rank reorder dynamically if needed.

const cfg = rpcConfig as RpcConfig;
const cdata = contractsData as unknown as {
  active: number;
  [k: string]: unknown;
};
const activeChainId = Number(cdata.active);

// Pick the RPC pool that matches the active chain in contracts.json. Falls back
// to the public RPC from contracts.json metadata if the pool is missing.
function poolForChain(chainId: number): string[] {
  if (chainId === 5003) {
    const v = cfg.mantleSepolia;
    return Array.isArray(v) ? (v as string[]) : [];
  }
  if (chainId === 5000) {
    const v = cfg.mantle;
    return Array.isArray(v) ? (v as string[]) : [];
  }
  return [];
}
const chainNet = (cdata[String(activeChainId)] ?? {}) as {
  network?: string;
  explorer?: string;
  rpc?: string;
};
const fallbackRpc = chainNet.rpc || "https://rpc.sepolia.mantle.xyz";
const rpcUrls = poolForChain(activeChainId);
const urls = rpcUrls.length > 0 ? rpcUrls : [fallbackRpc];

/** Active CryptoCocks chain — defined from /contracts.json so we can flip
 *  Sepolia → Mainnet by editing one JSON key.
 *
 *  multicall3 is required for useChallenges / useMyTokenIds / battle-detail
 *  reads. The canonical Multicall3 address (0xcA11…CA11) is deployed at the
 *  same CREATE2 address on both Mantle Sepolia and Mantle Mainnet. */
export const activeChain = defineChain({
  id: activeChainId,
  name: chainNet.network || "Mantle Sepolia",
  nativeCurrency: { name: "Mantle", symbol: "MNT", decimals: 18 },
  rpcUrls: { default: { http: urls } },
  blockExplorers: {
    default: { name: "Explorer", url: chainNet.explorer || "https://sepolia.mantlescan.xyz" },
  },
  contracts: {
    multicall3: { address: "0xcA11bde05977b3631167028862bE2a173976CA11" },
  },
  testnet: activeChainId === 5003,
});

/** Backwards-compatible export — existing imports of `mantleSepolia` keep working
 *  but the actual chain is whichever is active in contracts.json. After the
 *  mainnet flip, this object IS the mainnet chain. */
export const mantleSepolia = activeChain;

/** HTTP options for the viem http() transport.
 *
 *  `batch.batchSize: 16` keeps multicall payloads under the 413 ceiling
 *  some Mantle Sepolia public RPCs enforce; `wait: 0` dispatches the batch
 *  immediately rather than waiting for more calls to fill it (50ms wait
 *  was making single readContract calls feel sluggish).
 *
 *  `timeout: 4000` is the hang-protection. Mantle Sepolia public RPCs
 *  occasionally HANG instead of erroring; a 4s ceiling forces the call
 *  to reject so the fallback can rotate or React Query can show an error.
 *
 *  `retryCount: 0` because retrying the same broken RPC twice is wasted
 *  budget when fallback() can rotate to the next URL. */
const httpOpts = {
  batch: { batchSize: 16, wait: 0 },
  retryCount: 0,
  timeout: 4000,
};

export const config = createConfig({
  chains: [activeChain],
  connectors: [injected()],
  transports: {
    // Use the FIRST URL directly when there's only one healthy RPC; wrap in
    // fallback only when we have 2+. Skipping the fallback wrapper for a
    // single-URL pool avoids a class of viem batching bugs where calls
    // queued inside fallback() never flush. We still keep rank for the
    // multi-URL case so the fastest healthy endpoint is picked dynamically.
    [activeChain.id]: urls.length > 1
      ? fallback(
          urls.map((url) => http(url, httpOpts)),
          { rank: { interval: 60_000, sampleCount: 3, timeout: 1500 } },
        )
      : http(urls[0], httpOpts),
  },
});
