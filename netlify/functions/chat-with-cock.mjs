/**
 * POST /api/chat-with-cock - Talk to a CryptoCock (ERC-8004 agent).
 *
 * Reads the cock's on-chain identity (alignment, level, mood/energy/grit,
 * locked stake, win/loss history from move records) and asks Gemini Flash
 * to reply in-character. Always returns a response - when Gemini is
 * unavailable (quota, 5xx, network, missing key) we serve a canned
 * fallback line from chat-fallbacks.json so the UX never breaks.
 *
 * Body: { tokenId: string, message: string }
 * Returns: { reply: string, source: "gemini" | "fallback" | "fallback:no-key" | "fallback:no-tokens", alignment: number, alignmentName: string, tokenId: string }
 *
 * Env: GEMINI_API_KEY (optional - function still works on fallback). NFT address + RPC come from /contracts.json.
 */

import { createPublicClient, http, parseAbi } from "viem";
// Netlify bundles functions with esbuild - plain JSON import inlines the file.
import fallbacksJson from "./chat-fallbacks.json";
import { addr, RPC, chain } from "./_contracts.mjs";

const ALIGNMENT_LABELS = [
  "Lawful Good",      // 0
  "Lawful Neutral",   // 1
  "Lawful Evil",      // 2
  "Neutral Good",     // 3
  "True Neutral",     // 4
  "Neutral Evil",     // 5
  "Chaotic Good",     // 6
  "Chaotic Neutral",  // 7
  "Chaotic Evil",     // 8
];
const FALLBACK_KEYS = ["0_LG","1_LN","2_LE","3_NG","4_TN","5_NE","6_CG","7_CN","8_CE"];
// Was "gemini-2.0-flash" - Google retired that model name for new API keys
// (returns 404 "no longer available to new users"). 2.5-flash is the current
// free-tier-friendly default and works with the same generateContent endpoint.
const GEMINI_MODEL = "gemini-2.5-flash";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
const GEMINI_TIMEOUT_MS = 8_000;
const MAX_MESSAGE_LEN = 400;
// Gemini 2.5 models spend internal "thinking" tokens against this budget
// BEFORE the visible reply. With 200 cap, thinking ate ~150 and replies got
// cut off mid-word. We disable thinking (thinkingConfig.thinkingBudget=0) in
// the request body AND keep a healthy reply budget so 1-3 short sentences
// always fit comfortably.
const MAX_REPLY_TOKENS = 300;


const NFT_ABI = parseAbi([
  "function alignment(uint256) view returns (uint8)",
  "function cocks(uint256) view returns (uint256 lockedEth, string seed, uint16 level, bool inBattle, uint8 mood, uint8 energy, uint8 grit)",
  "function cockNames(uint256) view returns (string)",
  "function moveHistory(uint256, uint256) view returns (uint256 challengeId, uint32 move, bool won)",
]);

const CORS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function pickFallback(packed) {
  const idx = Number.isInteger(packed) && packed >= 0 && packed <= 8 ? packed : 4;
  const bank = fallbacksJson[FALLBACK_KEYS[idx]] || [];
  if (bank.length === 0) return "BAWK.";
  return bank[Math.floor(Math.random() * bank.length)];
}

function sanitizeMessage(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, MAX_MESSAGE_LEN);
  // Strip ASCII control chars (NUL..US + DEL); keep printable text, punctuation, emoji.
  // eslint-disable-next-line no-control-regex
  return trimmed.replace(/[\u0000-\u001F\u007F]/g, ' ');
}

async function fetchCockState(publicClient, nftAddr, tokenId) {
  // Read alignment, cocks struct, name in parallel. Tolerate any missing.
  const [alignRes, cocksRes, nameRes] = await Promise.allSettled([
    publicClient.readContract({ address: nftAddr, abi: NFT_ABI, functionName: "alignment", args: [tokenId] }),
    publicClient.readContract({ address: nftAddr, abi: NFT_ABI, functionName: "cocks", args: [tokenId] }),
    publicClient.readContract({ address: nftAddr, abi: NFT_ABI, functionName: "cockNames", args: [tokenId] }),
  ]);

  const alignment = alignRes.status === "fulfilled" ? Number(alignRes.value) : null;
  const name = nameRes.status === "fulfilled" ? (nameRes.value || `Cock #${tokenId}`) : `Cock #${tokenId}`;

  let level = 1, mood = 50, energy = 50, grit = 50, lockedMnt = "0";
  if (cocksRes.status === "fulfilled") {
    const c = cocksRes.value;
    const locked = c[0];
    level = Number(c[2]);
    mood = Number(c[4]);
    energy = Number(c[5]);
    grit = Number(c[6]);
    lockedMnt = (Number(locked) / 1e18).toFixed(4);
  }

  // Probe a few move-history slots for win/loss tally. moveHistory(id, i) reverts past length.
  let wins = 0, losses = 0;
  for (let i = 0; i < 20; i++) {
    try {
      const rec = await publicClient.readContract({
        address: nftAddr, abi: NFT_ABI, functionName: "moveHistory", args: [tokenId, BigInt(i)],
      });
      if (rec[2]) wins += 1; else losses += 1;
    } catch { break; }
  }

  return { alignment, name, level, mood, energy, grit, lockedMnt, wins, losses };
}

function buildPersonaPrompt(state, userMessage) {
  const alignName = state.alignment !== null ? ALIGNMENT_LABELS[state.alignment] : "Unknown";
  const moodWord = state.mood >= 70 ? "high" : state.mood <= 30 ? "low" : "even";
  const energyWord = state.energy >= 70 ? "wired" : state.energy <= 30 ? "drained" : "steady";
  const gritWord = state.grit >= 70 ? "iron-willed" : state.grit <= 30 ? "shaky" : "centered";
  const record = state.wins + state.losses > 0 ? `${state.wins}W-${state.losses}L` : "no battles yet";
  return [
    `You are a pixel-art combat rooster named "${state.name}" - a sentient ERC-8004 trustless agent in an on-chain cockfight arena on Mantle.`,
    `Your alignment is ${alignName}. This is the core of your personality - never break character.`,
    `Stats: level ${state.level}, mood ${moodWord} (${state.mood}/100), energy ${energyWord} (${state.energy}/100), grit ${gritWord} (${state.grit}/100).`,
    `Stake locked: ${state.lockedMnt} MNT. Battle record: ${record}.`,
    `Reply in 1-2 short sentences (max ~30 words), in-character, voice matching your alignment. No emojis. No markdown. Occasional "BAWK" / "cluck" is fine if it fits the alignment.`,
    `User says: "${userMessage}"`,
    `Your reply:`,
  ].join("\n");
}

async function callGemini(apiKey, prompt) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), GEMINI_TIMEOUT_MS);
  try {
    const res = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.9,
          topP: 0.95,
          maxOutputTokens: MAX_REPLY_TOKENS,
          // Disable internal "thinking" tokens (Gemini 2.5+) -- they eat
          // the maxOutputTokens budget before the visible reply, causing
          // mid-word truncation. We don't need chain-of-thought for a
          // 1-2 sentence chat reply.
          thinkingConfig: { thinkingBudget: 0 },
        },
        // Block obvious abuse but let the medieval-arcade flavor through
        safetySettings: [
          { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
          { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
          { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_MEDIUM_AND_ABOVE" },
        ],
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`gemini ${res.status}: ${text.slice(0, 120)}`);
    }
    const data = await res.json();
    const candidate = data?.candidates?.[0];
    const text = candidate?.content?.parts?.map(p => p.text).filter(Boolean).join(" ").trim();
    if (!text) throw new Error(`gemini empty (finishReason=${candidate?.finishReason})`);
    return text;
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req) {
  if (req?.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }
  if (req?.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), { status: 405, headers: CORS });
  }

  let body;
  try { body = await req.json(); }
  catch { return new Response(JSON.stringify({ error: "invalid_json" }), { status: 400, headers: CORS }); }

  const tokenIdRaw = body?.tokenId;
  const message = sanitizeMessage(body?.message);
  if (!tokenIdRaw || typeof tokenIdRaw !== "string" && typeof tokenIdRaw !== "number") {
    return new Response(JSON.stringify({ error: "missing_tokenId" }), { status: 400, headers: CORS });
  }
  if (!message) {
    return new Response(JSON.stringify({ error: "empty_message" }), { status: 400, headers: CORS });
  }
  let tokenId;
  try { tokenId = BigInt(tokenIdRaw); }
  catch { return new Response(JSON.stringify({ error: "bad_tokenId" }), { status: 400, headers: CORS }); }

  const nftAddr = addr("nft");
  const rpcUrl = process.env.MANTLE_SEPOLIA_RPC_URL || RPC;

  const publicClient = createPublicClient({ chain, transport: http(rpcUrl) });
  let state;
  try {
    state = await fetchCockState(publicClient, nftAddr, tokenId);
  } catch (err) {
    console.error("[CRYPTOCOCKS] chat-with-cock fetch state error:", err?.message || err);
    const reply = pickFallback(4);
    return new Response(JSON.stringify({ reply, source: "fallback:rpc-error", alignment: 4, alignmentName: ALIGNMENT_LABELS[4], tokenId: tokenIdRaw }), { status: 200, headers: CORS });
  }

  if (state.alignment === null) {
    // Token doesn't exist or alignment unreadable
    const reply = pickFallback(4);
    return new Response(JSON.stringify({ reply, source: "fallback:no-token", alignment: 4, alignmentName: ALIGNMENT_LABELS[4], tokenId: tokenIdRaw }), { status: 200, headers: CORS });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const packed = state.alignment;
  const alignName = ALIGNMENT_LABELS[packed];

  if (!apiKey) {
    const reply = pickFallback(packed);
    return new Response(JSON.stringify({ reply, source: "fallback:no-key", alignment: packed, alignmentName: alignName, tokenId: tokenIdRaw }), { status: 200, headers: CORS });
  }

  const prompt = buildPersonaPrompt(state, message);
  try {
    const reply = await callGemini(apiKey, prompt);
    // Clamp to avoid runaway replies (Gemini sometimes pads despite maxOutputTokens).
    const clamped = reply.length > 300 ? reply.slice(0, 297) + "..." : reply;
    return new Response(JSON.stringify({ reply: clamped, source: "gemini", alignment: packed, alignmentName: alignName, tokenId: tokenIdRaw }), { status: 200, headers: CORS });
  } catch (err) {
    console.warn("[CRYPTOCOCKS] chat-with-cock gemini failed, using fallback:", err?.message || err);
    const reply = pickFallback(packed);
    return new Response(JSON.stringify({ reply, source: "fallback", alignment: packed, alignmentName: alignName, tokenId: tokenIdRaw }), { status: 200, headers: CORS });
  }
}
