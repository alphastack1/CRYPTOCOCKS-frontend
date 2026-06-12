/**
 * HTTP-callable trigger: same logic as resolve-grid-battles but called on-demand.
 * Frontend calls this after setReady or on arena page load to check for timed-out battles.
 *
 * Env: DEPLOYER_PRIVATE_KEY (only). Arena address + RPC come from /contracts.json.
 */

import { createPublicClient, createWalletClient, http, parseAbi } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { addr, RPC, chain } from "./_contracts.mjs";

const ACCEPTED = 2;
const COMMITTED = 3;
const MAX_CHALLENGE_ID = 100;
const MAX_PER_RUN = 3;

const CORS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const ARENA_ABI = parseAbi([
  "function challenges(uint256) view returns (uint256 cock1Id, uint256 cock2Id, address fighter1, address fighter2, bytes32 commit1, bytes32 commit2, uint32 moves1, uint32 moves2, bool revealed1, bool revealed2, uint8 state, bool fighter1Ready, bool fighter2Ready, uint256 hypeEndsAt, uint256 readyTimeoutAt, address winner)",
  "function resolveByRevealTimeout(uint256 challengeId)",
  "function resolveByReadyTimeout(uint256 challengeId)",
]);

export default async function handler(req) {
  if (req?.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }

  console.log("[CRYPTOCOCKS] trigger-resolve invoked", { ts: new Date().toISOString() });

  const privateKey = process.env.DEPLOYER_PRIVATE_KEY;
  const arenaAddress = addr("arena");
  const rpcUrl = process.env.MANTLE_SEPOLIA_RPC_URL || RPC;

  if (!privateKey) {
    return new Response(JSON.stringify({ ok: false, reason: "missing_env" }), { status: 200, headers: CORS });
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
      // skip
    }
  }

  if (candidates.length === 0) {
    return new Response(JSON.stringify({ ok: true, processed: 0 }), { status: 200, headers: CORS });
  }

  let processed = 0;
  for (const item of candidates.slice(0, MAX_PER_RUN)) {
    try {
      const fnName = item.type === "ready_timeout" ? "resolveByReadyTimeout" : "resolveByRevealTimeout";
      console.log(`[CRYPTOCOCKS] trigger-resolve: ${fnName} challenge ${item.id}`);
      const hash = await walletClient.writeContract({
        address: arenaAddress,
        abi: ARENA_ABI,
        functionName: fnName,
        args: [BigInt(item.id)],
        account,
      });
      await publicClient.waitForTransactionReceipt({ hash, timeout: 20_000 });
      processed += 1;
    } catch (err) {
      console.error(`[CRYPTOCOCKS] trigger-resolve error (challenge ${item.id}):`, err.message || err);
    }
  }

  return new Response(JSON.stringify({ ok: true, processed, total: candidates.length }), { status: 200, headers: CORS });
}
