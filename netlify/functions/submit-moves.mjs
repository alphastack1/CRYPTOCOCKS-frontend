/**
 * submit-moves: Bot-assisted reveal endpoint.
 *
 * Frontend POSTs { challengeId, cockId, moves, salt } right after the player's setReady tx confirms.
 * The bot verifies the commitment matches on-chain, then calls revealMoves() when both players
 * have committed (state == Committed).
 *
 * Security:
 *   - Both players must commit BEFORE either can reveal (contract enforces state == Committed)
 *   - Moves+salt are never logged, never stored externally, never exposed via any API
 *   - HTTPS in transit (Netlify Functions served over TLS)
 *   - Commitment verified on-chain before revealing (prevents tampered submissions)
 *   - One submission per challengeId+cockId pair per function invocation
 *
 * Env: DEPLOYER_PRIVATE_KEY (only). Arena address + RPC come from /contracts.json.
 */

import { createPublicClient, createWalletClient, http, parseAbi, keccak256, encodePacked } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { baseSepolia } from "viem/chains";
import { addr, RPC } from "./_contracts.mjs";

const COMMITTED = 3;

const CORS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const ARENA_ABI = parseAbi([
  "function challenges(uint256) view returns (uint256 cock1Id, uint256 cock2Id, address fighter1, address fighter2, bytes32 commit1, bytes32 commit2, uint32 moves1, uint32 moves2, bool revealed1, bool revealed2, uint8 state, bool fighter1Ready, bool fighter2Ready, uint256 hypeEndsAt, uint256 readyTimeoutAt, address winner)",
  "function revealMoves(uint256 challengeId, uint256 cockId, uint32 moves, bytes32 salt)",
]);

export default async function handler(req) {
  // CORS preflight
  if (req?.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }

  if (req?.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, error: "POST only" }), { status: 405, headers: CORS });
  }

  const privateKey = process.env.DEPLOYER_PRIVATE_KEY;
  const arenaAddress = addr("arena");
  const rpcUrl = process.env.MANTLE_SEPOLIA_RPC_URL || RPC;

  if (!privateKey) {
    return new Response(JSON.stringify({ ok: false, error: "missing_env" }), { status: 200, headers: CORS });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: "invalid_json" }), { status: 400, headers: CORS });
  }

  const { challengeId, cockId, moves, salt } = body;

  // Validate inputs (DO NOT log moves or salt - only IDs for debugging)
  if (challengeId == null || cockId == null || moves == null || !salt) {
    console.log(`[CRYPTOCOCKS] submit-moves: missing fields (challengeId=${challengeId}, cockId=${cockId})`);
    return new Response(JSON.stringify({ ok: false, error: "missing_fields" }), { status: 400, headers: CORS });
  }

  const movesNum = Number(moves);
  if (!Number.isInteger(movesNum) || movesNum < 0 || movesNum > 0xFFFFFFFF) {
    return new Response(JSON.stringify({ ok: false, error: "invalid_moves" }), { status: 400, headers: CORS });
  }

  if (typeof salt !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(salt)) {
    return new Response(JSON.stringify({ ok: false, error: "invalid_salt" }), { status: 400, headers: CORS });
  }

  console.log(`[CRYPTOCOCKS] submit-moves: challengeId=${challengeId}, cockId=${cockId}`);

  const transport = http(rpcUrl);
  const publicClient = createPublicClient({ chain: baseSepolia, transport });
  const account = privateKeyToAccount(privateKey.startsWith("0x") ? privateKey : `0x${privateKey}`);
  const walletClient = createWalletClient({ account, chain: baseSepolia, transport });

  try {
    const numCockId = Number(cockId);
    const expectedCommit = keccak256(encodePacked(["uint32", "bytes32"], [movesNum >>> 0, salt]));

    // Poll until challenge reaches Committed state (both players have committed).
    // The POST may arrive before either player's setReady tx is mined, so we wait.
    const POLL_TIMEOUT = 90_000; // 90s - enough for both setReady txs to confirm
    const POLL_INTERVAL = 3_000;
    const pollStart = Date.now();
    let currentState = 0;
    let cock1Id, cock2Id, onChainCommit;

    while (Date.now() - pollStart < POLL_TIMEOUT) {
      const c = await publicClient.readContract({
        address: arenaAddress,
        abi: ARENA_ABI,
        functionName: "challenges",
        args: [BigInt(challengeId)],
      });

      cock1Id = Number(c[0]);
      cock2Id = Number(c[1]);
      currentState = Number(c[10]);
      onChainCommit = numCockId === cock1Id ? c[4] : c[5]; // commit1 or commit2

      if (currentState === COMMITTED) break;
      // If challenge already past Committed (revealing/completed/cancelled), no need to reveal
      if (currentState > COMMITTED) {
        console.log(`[CRYPTOCOCKS] submit-moves: challenge ${challengeId} already past Committed (state=${currentState})`);
        return new Response(JSON.stringify({ ok: false, error: "already_past_committed", state: currentState }), { status: 200, headers: CORS });
      }

      await new Promise(r => setTimeout(r, POLL_INTERVAL));
    }

    if (currentState !== COMMITTED) {
      console.log(`[CRYPTOCOCKS] submit-moves: timed out waiting for Committed (challenge ${challengeId}, state=${currentState})`);
      return new Response(JSON.stringify({ ok: false, error: "timeout_waiting_for_committed" }), { status: 200, headers: CORS });
    }

    // Verify this cock is part of the challenge
    if (numCockId !== cock1Id && numCockId !== cock2Id) {
      return new Response(JSON.stringify({ ok: false, error: "cock_not_in_challenge" }), { status: 400, headers: CORS });
    }

    // Verify commitment matches on-chain (prevents tampered submissions)
    if (expectedCommit.toLowerCase() !== onChainCommit.toLowerCase()) {
      console.log(`[CRYPTOCOCKS] submit-moves: commitment mismatch for challenge ${challengeId}, cock ${cockId}`);
      return new Response(JSON.stringify({ ok: false, error: "commitment_mismatch" }), { status: 400, headers: CORS });
    }

    // Call revealMoves on-chain
    const hash = await walletClient.writeContract({
      address: arenaAddress,
      abi: ARENA_ABI,
      functionName: "revealMoves",
      args: [BigInt(challengeId), BigInt(cockId), movesNum >>> 0, salt],
      account,
    });

    const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 30_000 });
    if (receipt.status !== "success") {
      console.error(`[CRYPTOCOCKS] submit-moves: revealMoves tx failed for challenge ${challengeId}`);
      return new Response(JSON.stringify({ ok: false, error: "tx_failed", hash }), { status: 200, headers: CORS });
    }

    console.log(`[CRYPTOCOCKS] submit-moves: revealed challenge ${challengeId}, cock ${cockId}, tx ${hash}`);
    return new Response(JSON.stringify({ ok: true, hash }), { status: 200, headers: CORS });
  } catch (err) {
    console.error(`[CRYPTOCOCKS] submit-moves error:`, err.message || err);
    return new Response(JSON.stringify({ ok: false, error: "internal", message: err.message }), { status: 500, headers: CORS });
  }
}
