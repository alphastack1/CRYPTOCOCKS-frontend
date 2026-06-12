/**
 * Central contract config – single source of truth.
 *
 * Reads from `/contracts.json` at repo root. To flip from Mantle Sepolia
 * (5003) to Mantle Mainnet (5000), edit the `"active"` key in contracts.json
 * AND fill in the mainnet `addresses` block. No env vars involved.
 */

import contractsData from "../../contracts.json";

type AddressMap = {
  treasury: string;
  traits: string;
  metadata: string;
  nft: string;
  arena: string;
  betting: string;
  care: string;
};

type Network = {
  network: string;
  explorer: string;
  rpc: string;
  deployedAt: string | null;
  deploymentNotes: string;
  addresses: { [K in keyof AddressMap]: string | null };
};

const data = contractsData as unknown as {
  active: number;
  [chainId: string]: unknown;
};

const active = data.active;
const networkData = data[String(active)] as Network | undefined;

if (!networkData) {
  throw new Error(
    `[contracts.json] no entry for active chainId ${active}. Update contracts.json.`
  );
}

function need(key: keyof AddressMap): `0x${string}` {
  const v = networkData!.addresses[key];
  if (!v || !v.startsWith("0x")) {
    throw new Error(
      `[contracts.json] missing or invalid address for "${key}" on chain ${active}. ` +
        `Update contracts.json with the deployed contract address.`
    );
  }
  return v as `0x${string}`;
}

export const CONTRACT_ADDRESSES = {
  chainId: active,
  TREASURY: need("treasury"),
  TRAITS: need("traits"),
  NFT: need("nft"),
  ARENA: need("arena"),
  BETTING: need("betting"),
  CARE: need("care"),
} as const;

/** Network metadata also exported for places that need explorer/RPC URLs. */
export const NETWORK_META = {
  chainId: active,
  name: networkData.network,
  explorer: networkData.explorer,
  rpc: networkData.rpc,
} as const;

/** Grid Battle move types (3 bits each, 10 moves packed in uint32). */
export const GRID_MOVE = { UP: 0, DOWN: 1, LEFT: 2, RIGHT: 3 } as const;
export const GRID_MOVE_NAMES = ["Up", "Down", "Left", "Right"] as const;
/** No collision turn sentinel (coin-flip winner). */
export const NO_COLLISION_TURN = 255;

/** Economics: 1% mint fee on top; 6.9% each fighter; 0.2% pool fee. All protocol fees go to TREASURY config key (fee recipient address). */
export const ECONOMICS = {
  MINT_FEE_PCT_ON_TOP: 1,
  BETTING_POOL_FEE_PCT: 0.2,
  FIGHTER_REWARD_PCT_EACH: 6.9,
  // Minimums (MNT): set in contract; mirrored here for frontend display.
  MIN_LOCKED_MNT: 5,
  MIN_MINT_TOTAL_MNT: 5.05,
  MIN_BET_MNT: 0.5,
} as const;

/** ERC-8004: canonical Mantle Sepolia registries (for reference / future mirror feature). */
export const ERC8004_REGISTRIES = {
  IDENTITY: "0x8004A818BFB912233c491871b3d84c89A494BD9e",
  REPUTATION: "0x8004B663056A597Dffe9eCcC1965A193B7388713",
} as const;

/** D&D 9-alignment labels keyed by packed value (lawChaos * 3 + goodEvil). */
export const ALIGNMENT_LABELS = [
  "Lawful Good",      // 0
  "Lawful Neutral",   // 1
  "Lawful Evil",      // 2
  "Neutral Good",     // 3
  "True Neutral",     // 4
  "Neutral Evil",     // 5
  "Chaotic Good",     // 6
  "Chaotic Neutral",  // 7
  "Chaotic Evil",     // 8
] as const;

export const ALIGNMENT_CODES = [
  "LG", "LN", "LE",
  "NG", "TN", "NE",
  "CG", "CN", "CE",
] as const;

/**
 * SNES-friendly badge palette keyed by packed alignment.
 * Color signals: blue=Lawful, gold=Neutral-axis, magenta=Chaotic;
 * green/white text=Good, gray=Neutral, red=Evil. Always 2px black border.
 */
export const ALIGNMENT_COLORS: ReadonlyArray<{ bg: string; fg: string }> = [
  { bg: "#4466ff", fg: "#ffd700" }, // 0 LG  royal blue / gold
  { bg: "#4466ff", fg: "#ffffff" }, // 1 LN  royal blue / white
  { bg: "#4466ff", fg: "#ff3333" }, // 2 LE  royal blue / red
  { bg: "#1a8a6a", fg: "#ffd700" }, // 3 NG  jade teal / gold
  { bg: "#555555", fg: "#ffffff" }, // 4 TN  gray / white
  { bg: "#cc3333", fg: "#ffffff" }, // 5 NE  scarlet / white
  { bg: "#cc6699", fg: "#ffd700" }, // 6 CG  hot pink / gold
  { bg: "#cc6699", fg: "#ffffff" }, // 7 CN  hot pink / white
  { bg: "#000000", fg: "#ff3333" }, // 8 CE  black / red
] as const;
