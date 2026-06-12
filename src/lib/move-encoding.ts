/**
 * Grid Battle: 10 moves × 3 bits = 30 bits in uint32.
 * Move: UP=0, DOWN=1, LEFT=2, RIGHT=3. No STAY - players must always move.
 */

export const MOVE_UP = 0;
export const MOVE_DOWN = 1;
export const MOVE_LEFT = 2;
export const MOVE_RIGHT = 3;

export const GRID_SIZE = 4;
export const TOTAL_MOVES = 10;
export const PLAYER1_START = { x: 0, y: 0 };
export const PLAYER2_START = { x: 3, y: 3 };

export type Move = 0 | 1 | 2 | 3;

/** Encode 10 moves (each 0–3) into a single uint32. */
export function encodeMoves(moves: number[]): number {
  if (moves.length !== TOTAL_MOVES) throw new Error(`Must provide exactly ${TOTAL_MOVES} moves`);
  let encoded = 0;
  for (let i = 0; i < TOTAL_MOVES; i++) {
    const m = moves[i];
    if (m < 0 || m > 3) throw new Error(`Invalid move at ${i}: ${m} (only UP/DOWN/LEFT/RIGHT allowed)`);
    encoded |= (m << (i * 3));
  }
  return encoded >>> 0;
}

/** Decode uint32 to 10 moves. */
export function decodeMoves(encoded: number): Move[] {
  const moves: Move[] = [];
  for (let i = 0; i < TOTAL_MOVES; i++) {
    moves.push(((encoded >> (i * 3)) & 7) as Move);
  }
  return moves;
}

export interface Position {
  x: number;
  y: number;
}

/** Convert a path (sequence of positions) to moves (UP/DOWN/LEFT/RIGHT). Path must have exactly TOTAL_MOVES+1 entries. */
export function pathToMoves(path: Position[]): Move[] {
  const moves: Move[] = [];
  for (let i = 1; i < path.length && moves.length < TOTAL_MOVES; i++) {
    const prev = path[i - 1];
    const curr = path[i];
    if (curr.x < prev.x) moves.push(MOVE_LEFT);
    else if (curr.x > prev.x) moves.push(MOVE_RIGHT);
    else if (curr.y < prev.y) moves.push(MOVE_UP);
    else if (curr.y > prev.y) moves.push(MOVE_DOWN);
    // No STAY - skip duplicate positions
  }
  return moves.slice(0, TOTAL_MOVES);
}

function applyMove(pos: Position, move: Move): Position {
  if (move === MOVE_UP && pos.y > 0) return { x: pos.x, y: pos.y - 1 };
  if (move === MOVE_DOWN && pos.y < GRID_SIZE - 1) return { x: pos.x, y: pos.y + 1 };
  if (move === MOVE_LEFT && pos.x > 0) return { x: pos.x - 1, y: pos.y };
  if (move === MOVE_RIGHT && pos.x < GRID_SIZE - 1) return { x: pos.x + 1, y: pos.y };
  return pos;
}

/** How many moves a player has made by a given sub-turn (0..19). P1 moves on even turns, P2 on odd. */
export function movesMadeForTurn(turn: number, isPlayer1: boolean): number {
  if (turn < 0) return 0;
  if (isPlayer1) return Math.min(TOTAL_MOVES, Math.floor(turn / 2) + 1);
  if (turn === 0) return 0;
  return Math.min(TOTAL_MOVES, Math.floor((turn - 1) / 2) + 1);
}

/** Simulate a battle: returns the sub-turn of first collision, or 255 if no collision (coin flip). */
export function simulateBattle(p1Moves: Move[], p2Moves: Move[]): number {
  const p1Path = movesToPath(p1Moves, true);
  const p2Path = movesToPath(p2Moves, false);
  const turnCount = TOTAL_MOVES * 2;

  for (let turn = 0; turn < turnCount; turn++) {
    const p1Idx = movesMadeForTurn(turn, true);
    const p2Idx = movesMadeForTurn(turn, false);
    if (p1Path[p1Idx].x === p2Path[p2Idx].x && p1Path[p1Idx].y === p2Path[p2Idx].y) {
      return turn;
    }
  }
  return 255; // NO_COLLISION_TURN - coin flip
}

/** Convert moves back into a path of positions (length TOTAL_MOVES + 1). */
export function movesToPath(moves: Move[], isPlayer1: boolean): Position[] {
  const start = isPlayer1 ? PLAYER1_START : PLAYER2_START;
  const path: Position[] = [{ x: start.x, y: start.y }];
  for (let i = 0; i < TOTAL_MOVES; i++) {
    const move = moves[i] ?? MOVE_RIGHT; // fallback (should not happen - all 10 must be set)
    const next = applyMove(path[path.length - 1], move);
    path.push(next);
  }
  return path;
}
