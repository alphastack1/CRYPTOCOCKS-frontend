/**
 * Client-side cock-sprite renderer. Mirrors the on-chain _generateSVG() pipeline
 * from CockMetadata.sol exactly, BUT lets us:
 *   - Render with transparent background (skip bg color + pattern layers)
 *   - Apply animation poses by mutating the pixel grid before serialization
 *   - Avoid an RPC roundtrip + base64 decode for every sprite render
 *
 * The trait data (body bytes, headgear, palette) is baked into trait-data.ts
 * via scripts/dump-trait-data.js after each contract redeploy.
 */
import {
  PALETTE,
  BODY_CLASSIC,
  BEAK_ORANGE,
  HEADGEAR_COUNT,
  HEADGEAR_GRIDS,
  BODY_COLOR_INDICES,
  HEADGEAR_COLOR_INDICES,
  BG_COLORS,
  type Grid,
} from "./trait-data";
// Use viem (the project's standard hashing lib) — `ethers` is not in
// package.json, so importing from it broke the Netlify build even though
// it worked locally with a stale node_modules cache.
import { keccak256, encodePacked } from "viem";

export type Pose =
  | "idle"        // base render
  | "blink"       // base + eye-pixel hidden (use opacity in CSS, or this for hard swap)
  | "walk-a"     // leg-forward frame A
  | "walk-b"     // leg-forward frame B
  | "peck"        // head rotated down; we draw at base, CSS rotates wrapper
  | "sleep"       // closed eye; layered "Z" elsewhere
  | "win"        // leg up triumph
  | "burn-1"     // pixel decay frame 1 (20% red)
  | "burn-2"     // 40% red
  | "burn-3"     // 60% black ash
  | "burn-4"     // 80% gone
  | "burn-5";    // 100% transparent (empty grid)

interface RenderOpts {
  seed: string;
  tokenId: bigint | number | string;
  pose?: Pose;
  /** Override visible size of the SVG (defaults to 480, matching contract). */
  pixelSize?: number;
  /** When true, render width="100%" height="100%" so the SVG scales to its
   *  parent container instead of a fixed pixel size. */
  fillParent?: boolean;
}

/**
 * The on-chain BG color the contract paints behind a cock in its tokenURI
 * render. Useful for the CockCard thumbnail so the mini sprite sits on
 * the SAME color as the NFT looks on chain instead of a generic black tile.
 *
 * Mirrors CockMetadata._buildSVG: bgPresetIdx = (seedHash[5] << 8) | seedHash[6].
 */
export function cockBgColor(seed: string, tokenId: bigint | number | string): string {
  const sh = seedHash(seed, tokenId);
  const bgPresetIdx = (sh[5] << 8) | sh[6];
  return BG_COLORS[bgPresetIdx % BG_COLORS.length];
}

/** Mirror keccak256(abi.encodePacked(seed, tokenId)) - same hash the contract computes. */
function seedHash(seed: string, tokenId: bigint | number | string): Uint8Array {
  const tid = typeof tokenId === "bigint" ? tokenId : BigInt(tokenId);
  // viem encodePacked + keccak256 = identical to abi.encodePacked + keccak256
  // (same byte layout as ethers' solidityPacked; both return a 0x-prefixed hex hash).
  const packed = encodePacked(["string", "uint256"], [seed, tid]);
  const hex = keccak256(packed).slice(2); // 64 chars = 32 bytes
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}

/** Build the 576-byte pixel grid for a cock at the given pose. */
export function buildGrid(seed: string, tokenId: bigint | number | string, pose: Pose = "idle"): Grid {
  // Burn-5 is the empty terminal frame
  if (pose === "burn-5") return new Uint8Array(576);

  const sh = seedHash(seed, tokenId);

  // 1. base body
  const grid = new Uint8Array(576);
  for (let i = 0; i < 576; i++) grid[i] = BODY_CLASSIC[i];

  // 2. body color: replace 0x07 (Earth Brown) with picked color
  const bodyColorIdx = sh[4] % 10;
  const newBody = BODY_COLOR_INDICES[bodyColorIdx];
  for (let i = 0; i < 576; i++) if (grid[i] === 0x07) grid[i] = newBody;

  // 2b. wing color: replace 0x08 (Cinnamon) with a different palette pick
  const wingOffset = 1 + (sh[7] % 9); // 1-9 - ensures wingIdx !== bodyColorIdx
  const wingColorIdx = (bodyColorIdx + wingOffset) % 10;
  const newWing = BODY_COLOR_INDICES[wingColorIdx];
  for (let i = 0; i < 576; i++) if (grid[i] === 0x08) grid[i] = newWing;

  // 3. headgear overlay
  const headgearShapeIdx = sh[10] % HEADGEAR_COUNT;
  const headgearColorIdx = sh[11] % 3;
  const hgColor = HEADGEAR_COLOR_INDICES[headgearColorIdx];
  const hg = HEADGEAR_GRIDS[headgearShapeIdx];
  for (let i = 0; i < 576; i++) {
    if (hg[i] === 0x05) grid[i] = hgColor; // colorable accent
    else if (hg[i] !== 0x00) grid[i] = hg[i]; // fixed colors (outline etc.)
  }

  // 4. beak overlay (always orange)
  for (let i = 0; i < 576; i++) if (BEAK_ORANGE[i] !== 0x00) grid[i] = BEAK_ORANGE[i];

  // 5. pose transformations
  applyPose(grid, pose, sh);

  return grid;
}

/**
 * Apply a pose by mutating the grid in place.
 *
 * Design rule: pose mutations should NEVER warp the cock's anatomy. They are
 * limited to whole-sprite Y shifts (the cock moves as a rigid sprite) and a
 * one-pixel eye recolor for blink/sleep. Anything more nuanced (peck head
 * rotation, beak open, wing flap) is the wrapper's job via CSS transform.
 *
 * BODY_CLASSIC anatomy (verified from the actual byte array via grid dump):
 *   rows  3-4  : red comb tips (palette 5)
 *   row     5  : black outline of head top
 *   rows  6-9  : head
 *   row     7  : eye = single white pixel (palette 10) at column 16
 *   row     7  : beak '66' at columns 18-19 (palette 6); wattle '5' at col 19
 *                rows 8-9 trailing below the beak
 *   rows 10-19 : body + wing (wing at rows 15-17, palette 8)
 *   rows 20-21 : leg outlines (palette 11) at columns 12 + 15
 *   row    22  : feet pixels (palette 6) at columns 12-13 and 15-16
 *
 * Bound check for shifts:
 *   - cock occupies rows 3-22, leaving 3 rows of headroom above + 1 below
 *   - shift up by ≤3 and down by ≤1 without clipping any pixel out of frame
 */
const EYE_IDX = 7 * 24 + 16;             // (16, 7) single white eye pixel
const EYE_CLOSED_COLOR = 11;             // palette 11 = black outline

function applyPose(grid: Grid, pose: Pose, _sh: Uint8Array): void {
  if (pose === "idle") return;

  if (pose === "walk-a") {
    // Up frame of the walking bob. Pure Y-shift - no anatomy edits.
    shiftGridY(grid, -1);
    return;
  }
  if (pose === "walk-b") {
    // Down frame of the walking bob. Pure Y-shift - no anatomy edits.
    // Combined with walk-a this gives the cock a 2-pixel vertical bounce
    // (~8% of sprite height) which reads clearly as walking at 240px render.
    shiftGridY(grid, 1);
    return;
  }
  if (pose === "win") {
    // Triumphant rear-up. Shift up 2 - top of comb lands at row 1, still
    // well within the 24×24 grid. No anatomy edits.
    shiftGridY(grid, -2);
    return;
  }
  if (pose === "peck") {
    // Intentional no-op (renders identical to idle). Pose-level grid
    // mutation can't bow the head without warping the neck-to-body
    // transition and clipping the wattle. A proper peck wants a CSS
    // rotate transform on the wrapper anchored to the cock's feet -
    // we'll wire that on the sprite component later.
    return;
  }
  if (pose === "blink") {
    // Close the eye: white pixel becomes the outline color.
    grid[EYE_IDX] = EYE_CLOSED_COLOR;
    return;
  }
  if (pose === "sleep") {
    // Closed eye + cock settles down 1 row. Bottom of feet ends at row 23,
    // last row of the grid - no clipping.
    grid[EYE_IDX] = EYE_CLOSED_COLOR;
    shiftGridY(grid, 1);
    return;
  }
  // Burn frames - randomly turn cock pixels into ash/red/transparent. Stable
  // seed means burn-2 always looks like burn-2 (no flicker between renders).
  const burnPct: Record<string, number> = {
    "burn-1": 0.2, "burn-2": 0.45, "burn-3": 0.7, "burn-4": 0.9,
  };
  const pct = burnPct[pose];
  if (pct === undefined) return;
  let rngSeed = 1234567;
  const rand = () => {
    rngSeed = (rngSeed * 9301 + 49297) % 233280;
    return rngSeed / 233280;
  };
  for (let i = 0; i < 576; i++) {
    if (grid[i] === 0) continue;
    if (rand() < pct) {
      // Early burn = red embers, late burn = transparent (gone)
      grid[i] = pct >= 0.6 ? 0 : 5;
    }
  }
}

function shiftGridY(grid: Grid, dy: number): void {
  if (dy === 0) return;
  const copy = new Uint8Array(grid);
  grid.fill(0);
  for (let y = 0; y < 24; y++) {
    const sy = y - dy;
    if (sy < 0 || sy >= 24) continue;
    for (let x = 0; x < 24; x++) {
      grid[y * 24 + x] = copy[sy * 24 + x];
    }
  }
}

/** Convert a pixel grid to an SVG string, run-length-encoded horizontally.
 *
 * The viewBox is intentionally OFFSET so the cock's visual content centers
 * inside the visible area. BODY_CLASSIC content spans (x: 4-21, y: 3-23),
 * giving a content center at (12.5, 13). The naive viewBox "0 0 24 24" has
 * center (12, 12) - a 0.5px-right, 1px-down bias that makes the cock look
 * slightly off-centre when scaled up to 240+px. Shifting viewBox by
 * (+0.5, +1) realigns the content centre to the viewport centre.
 *
 * Pose shifts (walk-a -1, walk-b +1, win -2, sleep +1) stay safely within
 * the 24×24 grid, so the offset never clips a pose frame.
 */
export function gridToSVG(grid: Grid, pixelSize: number = 480, fillParent = false): string {
  const rects: string[] = [];
  for (let y = 0; y < 24; y++) {
    let x = 0;
    while (x < 24) {
      const idx = grid[y * 24 + x];
      if (idx === 0) {
        x++;
        continue;
      }
      // RLE: combine consecutive same-color pixels
      let w = 1;
      while (x + w < 24 && grid[y * 24 + x + w] === idx) w++;
      rects.push(
        `<rect x="${x}" y="${y}" width="${w}" height="1" fill="${PALETTE[idx]}"/>`
      );
      x += w;
    }
  }
  const w = fillParent ? "100%" : String(pixelSize);
  const h = fillParent ? "100%" : String(pixelSize);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0.5 1 24 24" width="${w}" height="${h}" preserveAspectRatio="xMidYMax meet" shape-rendering="crispEdges">${rects.join("")}</svg>`;
}

/**
 * Convenience: render a cock at the given pose. Always transparent background -
 * the scene backdrops handle the world art, the sprite just provides the cock.
 * (The on-chain SVG has BG color + pattern; we intentionally skip that here so
 * the same cock can be composited over Coop / Kitchen / Arena scenes.)
 */
export function renderCockSVG(opts: RenderOpts): string {
  const grid = buildGrid(opts.seed, opts.tokenId, opts.pose ?? "idle");
  return gridToSVG(grid, opts.pixelSize ?? 480, opts.fillParent);
}
