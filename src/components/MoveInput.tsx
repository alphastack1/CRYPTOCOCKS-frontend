"use client";

import { useState, useCallback } from "react";
import {
  GRID_SIZE,
  TOTAL_MOVES,
  MOVE_UP,
  MOVE_DOWN,
  MOVE_LEFT,
  MOVE_RIGHT,
  PLAYER1_START,
  PLAYER2_START,
  type Position,
  type Move,
} from "@/lib/move-encoding";

function applyMove(pos: Position, move: Move): Position {
  if (move === MOVE_UP && pos.y > 0) return { x: pos.x, y: pos.y - 1 };
  if (move === MOVE_DOWN && pos.y < GRID_SIZE - 1) return { x: pos.x, y: pos.y + 1 };
  if (move === MOVE_LEFT && pos.x > 0) return { x: pos.x - 1, y: pos.y };
  if (move === MOVE_RIGHT && pos.x < GRID_SIZE - 1) return { x: pos.x + 1, y: pos.y };
  return pos;
}

function isAdjacent(a: Position, b: Position): boolean {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  return (dx === 1 && dy === 0) || (dx === 0 && dy === 1);
}

interface MoveInputProps {
  isPlayer1: boolean;
  onConfirm: (moves: number[]) => void;
  onCancel: () => void;
  disabled?: boolean;
}

export function MoveInput({ isPlayer1, onConfirm, onCancel, disabled }: MoveInputProps) {
  const start = isPlayer1 ? PLAYER1_START : PLAYER2_START;
  const opponentStart = isPlayer1 ? PLAYER2_START : PLAYER1_START;
  const [moves, setMoves] = useState<Move[]>([]);

  // Compute current path from moves
  const path: Position[] = [start];
  for (const m of moves) {
    path.push(applyMove(path[path.length - 1], m));
  }
  const current = path[path.length - 1];
  const movesLeft = TOTAL_MOVES - moves.length;
  const canAddMore = moves.length < TOTAL_MOVES;

  // D-pad move handler
  const addMove = useCallback(
    (move: Move) => {
      if (!canAddMore || disabled) return;
      setMoves((prev) => [...prev, move]);
    },
    [canAddMore, disabled]
  );

  // Check if a D-pad direction is valid from current position
  const canMove = (move: Move): boolean => {
    if (!canAddMore || disabled) return false;
    const next = applyMove(current, move);
    return next.x !== current.x || next.y !== current.y; // must actually move
  };

  // Undo last move
  const handleUndo = useCallback(() => {
    setMoves((prev) => prev.slice(0, -1));
  }, []);

  // Reset all moves
  const handleReset = useCallback(() => {
    setMoves([]);
  }, []);

  // Grid cell click (secondary input - click adjacent cell to move there)
  const handleCellClick = useCallback(
    (x: number, y: number) => {
      if (!canAddMore || disabled) return;
      const next = { x, y };
      // Clicking same cell does nothing (no STAY move)
      if (next.x === current.x && next.y === current.y) return;
      if (!isAdjacent(current, next)) return;
      // Determine direction
      if (next.x < current.x) addMove(MOVE_LEFT);
      else if (next.x > current.x) addMove(MOVE_RIGHT);
      else if (next.y < current.y) addMove(MOVE_UP);
      else if (next.y > current.y) addMove(MOVE_DOWN);
    },
    [current, canAddMore, disabled, addMove]
  );

  // Confirm: all 10 moves must be picked (no padding)
  const handleConfirm = useCallback(() => {
    if (moves.length !== TOTAL_MOVES) return;
    if (typeof window !== "undefined") console.log("[CRYPTOCOCKS] MoveInput confirm", { moves, isPlayer1 });
    onConfirm(moves);
  }, [moves, onConfirm, isPlayer1]);

  // Build path index for grid display
  const pathIndex: Record<string, number> = {};
  path.forEach((p, i) => {
    pathIndex[`${p.x},${p.y}`] = i;
  });

  return (
    <div className="bg-black p-4 border-4 border-[var(--accent-gold)] space-y-4 w-full">
      {/* Instruction - the WHY, not the HOW */}
      <p className="text-[10px] font-black text-[var(--accent-gold)] uppercase tracking-wide text-center">
        PICK {TOTAL_MOVES} MOVES - TRY TO INTERCEPT THE ENEMY
      </p>

      {/* Move counter - big and clear */}
      <div className="flex items-center justify-center gap-3">
        <div className="flex items-center gap-1">
          {Array.from({ length: TOTAL_MOVES }, (_, i) => (
            <div
              key={i}
              className={`w-3 h-3 border border-black ${
                i < moves.length ? "bg-[var(--accent-gold)]" : "bg-[var(--bg-panel)]"
              }`}
            />
          ))}
        </div>
        <span className="text-[12px] font-black text-white">
          {moves.length} / {TOTAL_MOVES}
        </span>
      </div>

      {/* Grid - read-only visual preview */}
      <div className="flex justify-center">
        <div
          className="inline-grid gap-0.5"
          style={{
            gridTemplateColumns: `repeat(${GRID_SIZE}, 2.5rem)`,
            gridTemplateRows: `repeat(${GRID_SIZE}, 2.5rem)`,
          }}
        >
          {Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, i) => {
            const x = i % GRID_SIZE;
            const y = Math.floor(i / GRID_SIZE);
            const key = `${x},${y}`;
            const isStart = x === start.x && y === start.y;
            const isOpponentStart = x === opponentStart.x && y === opponentStart.y;
            const isCurrent = x === current.x && y === current.y;
            const idx = pathIndex[key];
            const isOnPath = idx !== undefined;
            const isAdj = isAdjacent(current, { x, y });

            return (
              <button
                key={key}
                type="button"
                disabled={disabled || (!canAddMore && !isCurrent) || (!isAdj && !isCurrent)}
                onClick={() => handleCellClick(x, y)}
                className={`w-10 h-10 border-2 flex items-center justify-center text-[10px] font-black transition-colors ${
                  isCurrent
                    ? "bg-[var(--accent-gold)] text-black border-[var(--accent-gold)] shadow-[0_0_8px_var(--accent-gold)]"
                    : isOnPath
                      ? "bg-[var(--accent-gold)]/60 text-black border-black"
                      : isOpponentStart
                        ? "bg-[var(--accent-red)]/20 border-[var(--accent-red)]/40"
                        : isAdj && canAddMore
                          ? "bg-[var(--bg-panel)] border-[var(--text-muted)] hover:border-[var(--accent-gold)] hover:bg-[var(--accent-gold)]/10"
                          : "bg-[var(--bg-panel)] border-[#222]"
                }`}
              >
                {isCurrent
                  ? "●"
                  : isOnPath && idx !== undefined
                    ? idx === 0
                      ? "S"
                      : idx
                    : isOpponentStart
                      ? "X"
                      : ""}
              </button>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="flex justify-center gap-4 text-[8px] font-black uppercase text-[var(--text-muted)]">
        <span><span className="inline-block w-2.5 h-2.5 bg-[var(--accent-gold)] border border-black mr-1 align-middle" />YOU</span>
        <span><span className="inline-block w-2.5 h-2.5 bg-[var(--accent-red)]/30 border border-[var(--accent-red)]/40 mr-1 align-middle" />ENEMY</span>
      </div>

      {/* D-pad controls - primary input */}
      <div className="flex justify-center">
        <div className="grid grid-cols-3 gap-1" style={{ width: "fit-content" }}>
          {/* Row 1: empty, UP, empty */}
          <div />
          <button
            type="button"
            onClick={() => addMove(MOVE_UP)}
            disabled={!canMove(MOVE_UP)}
            className="w-12 h-12 bg-[var(--bg-light)] border-4 border-black text-[14px] font-black text-white hover:bg-[var(--accent-gold)] hover:text-black transition-colors disabled:opacity-20 disabled:hover:bg-[var(--bg-light)] disabled:hover:text-white flex items-center justify-center"
          >
            ▲
          </button>
          <div />

          {/* Row 2: LEFT, center, RIGHT */}
          <button
            type="button"
            onClick={() => addMove(MOVE_LEFT)}
            disabled={!canMove(MOVE_LEFT)}
            className="w-12 h-12 bg-[var(--bg-light)] border-4 border-black text-[14px] font-black text-white hover:bg-[var(--accent-gold)] hover:text-black transition-colors disabled:opacity-20 disabled:hover:bg-[var(--bg-light)] disabled:hover:text-white flex items-center justify-center"
          >
            ◄
          </button>
          <div className="w-12 h-12 bg-[var(--bg-panel)] border-4 border-[#222] flex items-center justify-center text-[10px] font-black text-[var(--text-muted)]">
            ✦
          </div>
          <button
            type="button"
            onClick={() => addMove(MOVE_RIGHT)}
            disabled={!canMove(MOVE_RIGHT)}
            className="w-12 h-12 bg-[var(--bg-light)] border-4 border-black text-[14px] font-black text-white hover:bg-[var(--accent-gold)] hover:text-black transition-colors disabled:opacity-20 disabled:hover:bg-[var(--bg-light)] disabled:hover:text-white flex items-center justify-center"
          >
            ►
          </button>

          {/* Row 3: empty, DOWN, empty */}
          <div />
          <button
            type="button"
            onClick={() => addMove(MOVE_DOWN)}
            disabled={!canMove(MOVE_DOWN)}
            className="w-12 h-12 bg-[var(--bg-light)] border-4 border-black text-[14px] font-black text-white hover:bg-[var(--accent-gold)] hover:text-black transition-colors disabled:opacity-20 disabled:hover:bg-[var(--bg-light)] disabled:hover:text-white flex items-center justify-center"
          >
            ▼
          </button>
          <div />
        </div>
      </div>

      {/* Undo / Reset row */}
      <div className="flex justify-center gap-3">
        <button
          type="button"
          onClick={handleUndo}
          disabled={moves.length === 0 || disabled}
          className="text-[9px] font-black text-[var(--text-muted)] uppercase border-2 border-[var(--text-muted)] px-3 py-1.5 hover:border-white hover:text-white transition-colors disabled:opacity-30"
        >
          UNDO
        </button>
        <button
          type="button"
          onClick={handleReset}
          disabled={moves.length === 0 || disabled}
          className="text-[9px] font-black text-[var(--text-muted)] uppercase border-2 border-[var(--text-muted)] px-3 py-1.5 hover:border-white hover:text-white transition-colors disabled:opacity-30"
        >
          RESET
        </button>
      </div>

      {/* Confirm / Cancel */}
      <div className="flex gap-2 justify-center">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={disabled || moves.length !== TOTAL_MOVES}
          className="btn-retro btn-retro-gold text-[10px] min-h-[44px] px-6"
        >
          LOCK MOVES
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="text-[9px] font-black text-[var(--text-muted)] uppercase border-2 border-[var(--text-muted)] px-4 py-2 hover:border-white hover:text-white transition-colors"
        >
          CANCEL
        </button>
      </div>
    </div>
  );
}
