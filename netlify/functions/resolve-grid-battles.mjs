/**
 * Netlify Scheduled Function: resolve battles with commit-reveal.
 *
 * Scans challenges for:
 *   1. Committed (state=3) past hypeEndsAt → resolveByRevealTimeout (player didn't reveal in time)
 *   2. Accepted (state=2) past readyTimeoutAt → resolveByReadyTimeout (player didn't commit in time)
 *
 * Runs every 5 min; processes at most 3 challenges per run to stay under 30s.
 * Env: DEPLOYER_PRIVATE_KEY (only). Arena address + RPC come from /contracts.json.
 */

import { createPublicClient, createWalletClient, http, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { addr, RPC, chain } from "./_contracts.mjs";

const ACCEPTED = 2;
const COMMITTED = 3;
const MAX_CHALLENGE_ID = 100;
const MAX_PER_RUN = 3;

const ARENA_ABI = parseAbi([
  "function challenges(uint256) view returns (uint256 cock1Id, uint256 cock2Id, address fighter1, address fighter2, bytes32 commit1, bytes32 commit2, uint32 moves1, uint32 moves2, bool revealed1, bool revealed2, uint8 state, bool fighter1Ready, bool fighter2Ready, uint256 hypeEndsAt, uint256 readyTimeoutAt, address winner)",
  "function resolveByRevealTimeout(uint256 challengeId)",
  "function resolveByReadyTimeout(uint256 challengeId)",
]);

export const config = {
  schedule: "*/5 * * * *",
};

export default async function handler(req) {
  let nextRun;
  try {
    if (req && typeof req.json === "function") {
      const body = await req.json();
      nextRun = body?.next_run;
    }
  } catch {
    // no body
  }
  console.log("[CRYPTOCOCKS] resolve-grid-battles invoked", { next_run: nextRun });

  const privateKey = process.env.DEPLOYER_PRIVATE_KEY;
  const arenaAddress = addr("arena");
  const rpcUrl = process.env.MANTLE_SEPOLIA_RPC_URL || RPC;

  if (!privateKey) {
    console.warn("[CRYPTOCOCKS] resolve-grid-battles: missing DEPLOYER_PRIVATE_KEY");
    return new Response(JSON.stringify({ ok: false, reason: "missing_env" }), {
      status: 200, headers: { "Content-Type": "application/json" },
    });
  }

  const transport = http(rpcUrl);
  const publicClient = createPublicClient({ chain, transport });
  const account = privateKeyToAccount(privateKey.startsWith("0x") ? privateKey : `0x${privateKey}`);
  const walletClient = createWalletClient({ account, chain, transport });

  const now = Math.floor(Date.now() / 1000);
  const candidates = [];

  for (let id = 0; id <= MAX_CHALLENGE_ID; id++) {
    try {
      const c = await publicClient.readContract({
        address: arenaAddress,
        abi: ARENA_ABI,
        functionName: "challenges",
        args: [BigInt(id)],
      });
      const state = Number(c[10]);
      const hypeEndsAt = Number(c[13]);
      const readyTimeoutAt = Number(c[14]);

      if (state === COMMITTED && hypeEndsAt > 0 && hypeEndsAt <= now) {
        candidates.push({ id, type: "reveal_timeout" });
      } else if (state === ACCEPTED && readyTimeoutAt > 0 && readyTimeoutAt <= now) {
        candidates.push({ id, type: "ready_timeout" });
      }
    } catch {
      // Challenge doesn't exist or read failed - skip
    }
  }

  if (candidates.length === 0) {
    console.log("[CRYPTOCOCKS] resolve-grid-battles: no challenges to resolve");
    return new Response(JSON.stringify({ ok: true, processed: 0 }), {
      status: 200, headers: { "Content-Type": "application/json" },
    });
  }

  let processed = 0;
  for (const item of candidates.slice(0, MAX_PER_RUN)) {
    try {
      if (item.type === "ready_timeout") {
        console.log(`[CRYPTOCOCKS] resolving by ready timeout: challenge ${item.id}`);
        const hash = await walletClient.writeContract({
          address: arenaAddress,
          abi: ARENA_ABI,
          functionName: "resolveByReadyTimeout",
          args: [BigInt(item.id)],
          account,
        });
        await publicClient.waitForTransactionReceipt({ hash, timeout: 20_000 });
        processed += 1;
      } else if (item.type === "reveal_timeout") {
        console.log(`[CRYPTOCOCKS] resolving by reveal timeout: challenge ${item.id}`);
        const hash = await walletClient.writeContract({
          address: arenaAddress,
          abi: ARENA_ABI,
          functionName: "resolveByRevealTimeout",
          args: [BigInt(item.id)],
          account,
        });
        await publicClient.waitForTransactionReceipt({ hash, timeout: 20_000 });
        processed += 1;
      }
    } catch (err) {
      console.error(`[CRYPTOCOCKS] resolve-grid-battles error (challenge ${item.id}):`, err.message || err);
    }
  }

  console.log(`[CRYPTOCOCKS] resolve-grid-battles: processed ${processed}/${candidates.length}`);
  return new Response(JSON.stringify({ ok: true, processed, total: candidates.length }), {
    status: 200, headers: { "Content-Type": "application/json" },
  });
}
