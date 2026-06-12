import { ImageResponse } from "next/og";
import { createPublicClient, http, formatEther, defineChain } from "viem";
import arenaAbi from "@/abis/arena.json";
import { CONTRACT_ADDRESSES, NETWORK_META } from "@/config/contracts";
import { IS_TESTNET, NETWORK_NAME } from "@/config/app-config";

export const runtime = "edge";

const RPC_URL = NETWORK_META.rpc;

/* Inline minimal chain config so the og route doesn't pull in wagmi/connectors
 * (which bring browser-only deps that break the Edge runtime bundle). All chain
 * metadata flows from /contracts.json via NETWORK_META. */
const ogChain = defineChain({
  id: NETWORK_META.chainId,
  name: NETWORK_META.name,
  nativeCurrency: { name: "Mantle", symbol: "MNT", decimals: 18 },
  rpcUrls: { default: { http: [NETWORK_META.rpc] } },
  blockExplorers: { default: { name: "Explorer", url: NETWORK_META.explorer } },
  testnet: NETWORK_META.chainId === 5003,
});

/* ─── Brand palette (matches /globals.css) ─── */
const PAL = {
  bgDark: "#0a0a0a",
  bgPanel: "#1a1a1a",
  bgInner: "#262626",
  gold: "#ffcc00",
  goldDark: "#b38f00",
  red: "#ff3e3e",
  redDark: "#b30000",
  blue: "#00a2ff",
  blueDark: "#0066b3",
  text: "#ffffff",
  textMuted: "#aaa",
  textFaint: "#666",
};

/* ─── Typography (monospace stack — Press Start 2P would be ideal but
   requires loading a font Buffer; system mono renders consistently
   across all crawlers) ─── */
const mono = "monospace";
const serifFallback = "serif";

/* Netlify-Vary: tell Netlify's edge cache to key by the query params we
 * actually branch on (challengeId, v). Without this, Netlify defaults to
 * "cache by URL path only" and serves the same response for /api/og and
 * /api/og?challengeId=4 — which is what caused the battle card to display
 * the brand card. */
const ogHeaders = {
  "Cross-Origin-Resource-Policy": "cross-origin",
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "public, max-age=3600, s-maxage=3600",
  "Netlify-Vary": "query=challengeId|v",
};

const STATE_LABELS: Record<number, string> = {
  0: "NONE", 1: "OPEN", 2: "ACCEPTED", 3: "BETTING", 4: "RESOLVING", 5: "FINAL", 6: "CANCELLED",
};
const STATE_COLOR: Record<number, string> = {
  1: PAL.gold,
  2: PAL.gold,
  3: PAL.red,
  4: PAL.gold,
  5: "#22c55e",
  6: "#666",
};
const STATE_BG: Record<number, string> = {
  1: PAL.bgDark, 2: PAL.bgDark, 3: PAL.bgDark, 4: PAL.bgDark, 5: PAL.bgDark, 6: PAL.bgDark,
};

const NFT_ABI = [
  {
    type: "function", name: "cocks", stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [
      { name: "lockedEth", type: "uint256" },
      { name: "seed", type: "string" },
      { name: "level", type: "uint16" },
      { name: "inBattle", type: "bool" },
    ],
  },
  {
    type: "function", name: "tokenURI", stateMutability: "view",
    inputs: [{ name: "tokenId", type: "uint256" }],
    outputs: [{ type: "string" }],
  },
] as const;

const POOL_ABI = [
  {
    type: "function", name: "pools", stateMutability: "view",
    inputs: [{ name: "challengeId", type: "uint256" }],
    outputs: [
      { name: "isActive", type: "bool" },
      { name: "settled", type: "bool" },
      { name: "endsAt", type: "uint256" },
      { name: "totalBetsOn1", type: "uint256" },
      { name: "totalBetsOn2", type: "uint256" },
      { name: "winner", type: "uint8" },
      { name: "winningBets", type: "uint256" },
      { name: "remainingPool", type: "uint256" },
    ],
  },
] as const;

function extractSvgFromTokenUri(tokenUri: string): string | null {
  try {
    const base64Part = tokenUri.split(",")[1];
    if (!base64Part) return null;
    const json = JSON.parse(atob(base64Part));
    return json.image || null;
  } catch {
    return null;
  }
}

/** SNES double-border frame: thick outer black + gold inner + dark inner background.
 *  Use as the outermost wrapper of every card variant. */
function FrameShell({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        width: "1200px",
        height: "630px",
        background: PAL.bgDark,
        display: "flex",
        boxSizing: "border-box",
        padding: "0",
      }}
    >
      {/* Outer black border */}
      <div
        style={{
          flex: 1,
          background: "#000",
          padding: "8px",
          display: "flex",
        }}
      >
        {/* Gold band */}
        <div
          style={{
            flex: 1,
            background: PAL.gold,
            padding: "4px",
            display: "flex",
          }}
        >
          {/* Inner black hairline */}
          <div
            style={{
              flex: 1,
              background: "#000",
              padding: "2px",
              display: "flex",
            }}
          >
            {/* Paper — solid panel (vercel-og doesn't support repeating-linear-gradient,
               which is what we'd want for scanlines). Single linear-gradient gives
               a subtle top-to-bottom vignette instead, which reads as "screen". */}
            <div
              style={{
                flex: 1,
                background: `linear-gradient(180deg, ${PAL.bgPanel} 0%, ${PAL.bgDark} 100%)`,
                display: "flex",
                flexDirection: "column",
                position: "relative",
              }}
            >
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Big chunky pixel-style title with red drop shadow */
function PixelTitle({ children, size = 48, color = PAL.gold, shadow = PAL.redDark }: { children: React.ReactNode; size?: number; color?: string; shadow?: string }) {
  return (
    <div style={{ display: "flex", position: "relative" }}>
      {/* Drop shadow layer */}
      <div
        style={{
          position: "absolute",
          left: "4px",
          top: "4px",
          fontFamily: mono,
          fontSize: size,
          fontWeight: 900,
          letterSpacing: "0.08em",
          color: shadow,
          display: "flex",
        }}
      >
        {children}
      </div>
      {/* Main layer */}
      <div
        style={{
          fontFamily: mono,
          fontSize: size,
          fontWeight: 900,
          letterSpacing: "0.08em",
          color,
          display: "flex",
          position: "relative",
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** Stat chip — pixel-style pill with thick black border */
function Chip({ label, color = PAL.bgPanel, fg = PAL.gold, border = PAL.gold }: { label: string; color?: string; fg?: string; border?: string }) {
  return (
    <div
      style={{
        display: "flex",
        background: color,
        color: fg,
        border: `3px solid ${border}`,
        padding: "4px 10px",
        fontFamily: mono,
        fontSize: 14,
        fontWeight: 900,
        letterSpacing: "0.12em",
      }}
    >
      {label}
    </div>
  );
}

/** Single-cock card panel — used left/right of the VS for battle cards */
function CockPanel({
  svg, id, level, eth, accent,
}: { svg: string | null; id: string; level: number; eth: string; accent: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
      {/* Cock art with thick accent border + black drop */}
      <div
        style={{
          display: "flex",
          padding: "0",
          background: "#000",
          boxShadow: `6px 6px 0 ${PAL.bgDark}`,
        }}
      >
        <div style={{ background: accent, padding: "4px", display: "flex" }}>
          {svg ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={svg} width={180} height={180} alt="" />
          ) : (
            <div
              style={{
                display: "flex",
                width: 180,
                height: 180,
                background: PAL.bgDark,
                alignItems: "center",
                justifyContent: "center",
                fontFamily: mono,
                fontSize: 60,
                fontWeight: 900,
                color: accent,
              }}
            >
              {`#${id}`}
            </div>
          )}
        </div>
      </div>
      {/* COCK #N + chips */}
      <div
        style={{
          display: "flex",
          fontFamily: mono,
          fontSize: 20,
          fontWeight: 900,
          color: accent,
          letterSpacing: "0.1em",
        }}
      >
        {`COCK #${id}`}
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <Chip label={`LVL ${level}`} fg={accent} border={accent} />
        <Chip label={`${parseFloat(eth).toFixed(2)} MNT`} fg={PAL.gold} border={PAL.gold} />
      </div>
    </div>
  );
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const challengeIdParam = searchParams.get("challengeId");

  /* ─── BRAND CARD (no challengeId) ─── */
  if (challengeIdParam === null || challengeIdParam === "") {
    return new ImageResponse(
      (
        <FrameShell>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              flex: 1,
              gap: 18,
              padding: "40px",
            }}
          >
            {/* Tiny brand line */}
            <div
              style={{
                display: "flex",
                fontFamily: mono,
                fontSize: 16,
                letterSpacing: "0.4em",
                color: PAL.gold,
              }}
            >
              [ PRESS START ]
            </div>
            {/* Hero title */}
            <PixelTitle size={88}>CRYPTOCOCKS</PixelTitle>
            {/* Tagline as italic serif (contrast vs mono pixel) */}
            <div
              style={{
                display: "flex",
                fontFamily: serifFallback,
                fontStyle: "italic",
                fontSize: 26,
                color: PAL.text,
                marginTop: 8,
              }}
            >
              Hatch · Train · Fight · Bet · Burn
            </div>
            {/* Key claim */}
            <div
              style={{
                display: "flex",
                marginTop: 16,
                padding: "12px 28px",
                background: PAL.bgDark,
                border: `4px solid ${PAL.gold}`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontFamily: mono,
                  fontSize: 20,
                  fontWeight: 900,
                  color: PAL.gold,
                  letterSpacing: "0.15em",
                }}
              >
                WINNER TAKES THE LOSER&apos;S MNT
              </div>
            </div>
            {/* Sub line */}
            <div
              style={{
                display: "flex",
                marginTop: 8,
                fontFamily: mono,
                fontSize: 13,
                letterSpacing: "0.3em",
                color: PAL.textFaint,
              }}
            >
              {`LIVE ON ${IS_TESTNET ? `${NETWORK_NAME} · TESTNET` : NETWORK_NAME} · PERMA-DEATH ON-CHAIN`}
            </div>
          </div>
        </FrameShell>
      ),
      { width: 1200, height: 630, headers: ogHeaders }
    );
  }

  /* ─── BATTLE CARD ─── */
  const challengeId = challengeIdParam;
  const client = createPublicClient({
    chain: ogChain,
    transport: http(RPC_URL),
  });

  let cock1Id = "?";
  let cock2Id = "?";
  let cock1IdBigInt = 0n;
  let cock2IdBigInt = 0n;
  let state = 0;
  let cock1Level = 0;
  let cock2Level = 0;
  let cock1Eth = "0";
  let cock2Eth = "0";
  let cock1Svg: string | null = null;
  let cock2Svg: string | null = null;
  let totalPoolEth = "0";
  let hasCock2 = false;
  let stateBadge = "BATTLE";

  try {
    const c = (await client.readContract({
      address: CONTRACT_ADDRESSES.ARENA,
      abi: arenaAbi as unknown as readonly unknown[],
      functionName: "challenges",
      args: [BigInt(challengeId)],
    })) as [bigint, bigint, string, string, unknown, unknown, number];

    cock1IdBigInt = c[0];
    cock2IdBigInt = c[1];
    cock1Id = String(c[0]);
    cock2Id = String(c[1]);
    state = Number(c[6]);
    hasCock2 = cock2IdBigInt !== 0n;
    stateBadge = STATE_LABELS[state] || "BATTLE";

    const fetches: Promise<unknown>[] = [];
    fetches.push(client.readContract({
      address: CONTRACT_ADDRESSES.NFT, abi: NFT_ABI, functionName: "cocks", args: [cock1IdBigInt],
    }).catch(() => null));
    fetches.push(client.readContract({
      address: CONTRACT_ADDRESSES.NFT, abi: NFT_ABI, functionName: "tokenURI", args: [cock1IdBigInt],
    }).catch(() => null));
    if (hasCock2) {
      fetches.push(client.readContract({
        address: CONTRACT_ADDRESSES.NFT, abi: NFT_ABI, functionName: "cocks", args: [cock2IdBigInt],
      }).catch(() => null));
      fetches.push(client.readContract({
        address: CONTRACT_ADDRESSES.NFT, abi: NFT_ABI, functionName: "tokenURI", args: [cock2IdBigInt],
      }).catch(() => null));
    }
    fetches.push(client.readContract({
      address: CONTRACT_ADDRESSES.BETTING, abi: POOL_ABI, functionName: "pools", args: [BigInt(challengeId)],
    }).catch(() => null));

    const results = await Promise.all(fetches);

    const cock1Data = results[0] as [bigint, string, number, boolean] | null;
    if (cock1Data) {
      cock1Eth = formatEther(cock1Data[0]);
      cock1Level = Number(cock1Data[2]);
    }
    const cock1Uri = results[1] as string | null;
    if (cock1Uri) cock1Svg = extractSvgFromTokenUri(cock1Uri);

    if (hasCock2) {
      const cock2Data = results[2] as [bigint, string, number, boolean] | null;
      if (cock2Data) {
        cock2Eth = formatEther(cock2Data[0]);
        cock2Level = Number(cock2Data[2]);
      }
      const cock2Uri = results[3] as string | null;
      if (cock2Uri) cock2Svg = extractSvgFromTokenUri(cock2Uri);

      const poolData = results[4] as [boolean, boolean, bigint, bigint, bigint] | null;
      if (poolData) {
        const total = Number(poolData[3]) + Number(poolData[4]);
        totalPoolEth = formatEther(BigInt(total));
      }
    } else {
      const poolData = results[2] as [boolean, boolean, bigint, bigint, bigint] | null;
      if (poolData) {
        const total = Number(poolData[3]) + Number(poolData[4]);
        totalPoolEth = formatEther(BigInt(total));
      }
    }
  } catch {
    // Fallback: card still renders with default placeholder values
  }

  return new ImageResponse(
    (
      <FrameShell>
        {/* ─── Header band: title + battle ID + state badge ─── */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "24px 40px 0",
          }}
        >
          {/* Left: CRYPTOCOCKS + BATTLE #N */}
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <PixelTitle size={32}>CRYPTOCOCKS</PixelTitle>
            <div
              style={{
                display: "flex",
                fontFamily: mono,
                fontSize: 14,
                letterSpacing: "0.3em",
                color: PAL.textFaint,
                marginTop: 6,
              }}
            >
              {`> BATTLE #${challengeId}`}
            </div>
          </div>
          {/* Right: state badge */}
          <div
            style={{
              display: "flex",
              padding: "8px 18px",
              background: STATE_BG[state] || PAL.bgDark,
              border: `3px solid ${STATE_COLOR[state] || PAL.gold}`,
              color: STATE_COLOR[state] || PAL.gold,
              fontFamily: mono,
              fontSize: 18,
              fontWeight: 900,
              letterSpacing: "0.2em",
            }}
          >
            {stateBadge}
          </div>
        </div>

        {/* ─── VS arena ─── */}
        <div
          style={{
            display: "flex",
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            gap: 48,
            padding: "0 60px",
          }}
        >
          {/* Cock 1 */}
          <CockPanel svg={cock1Svg} id={cock1Id} level={cock1Level} eth={cock1Eth} accent={PAL.red} />

          {/* VS with sunburst-style box */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 8,
            }}
          >
            <PixelTitle size={80} color={PAL.gold} shadow={PAL.redDark}>VS</PixelTitle>
            <div
              style={{
                display: "flex",
                fontFamily: mono,
                fontSize: 11,
                color: PAL.textFaint,
                letterSpacing: "0.3em",
              }}
            >
              · · ·
            </div>
          </div>

          {/* Cock 2 OR OPEN SLOT */}
          {hasCock2 ? (
            <CockPanel svg={cock2Svg} id={cock2Id} level={cock2Level} eth={cock2Eth} accent={PAL.blue} />
          ) : (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  display: "flex",
                  padding: "4px",
                  background: PAL.gold,
                  boxShadow: `6px 6px 0 ${PAL.bgDark}`,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    width: 180,
                    height: 180,
                    background: PAL.bgDark,
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: mono,
                    fontSize: 88,
                    fontWeight: 900,
                    color: PAL.gold,
                  }}
                >
                  ?
                </div>
              </div>
              <div
                style={{
                  display: "flex",
                  fontFamily: mono,
                  fontSize: 20,
                  fontWeight: 900,
                  color: PAL.gold,
                  letterSpacing: "0.1em",
                }}
              >
                OPEN SLOT
              </div>
              <Chip label="ACCEPT TO FIGHT" fg={PAL.bgDark} color={PAL.gold} border={PAL.gold} />
            </div>
          )}
        </div>

        {/* ─── Footer: pool + tagline ─── */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 40px 22px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {Number(totalPoolEth) > 0 ? (
              <Chip label={`POOL · ${parseFloat(totalPoolEth).toFixed(2)} MNT`} fg={PAL.gold} border={PAL.gold} />
            ) : (
              <Chip label="POOL · 0 MNT" fg={PAL.textFaint} border={PAL.textFaint} />
            )}
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: mono,
              fontSize: 12,
              color: PAL.textFaint,
              letterSpacing: "0.3em",
            }}
          >
            COMMIT-REVEAL · 4×4 GRID · ON-CHAIN
          </div>
        </div>
      </FrameShell>
    ),
    { width: 1200, height: 630, headers: ogHeaders }
  );
}
