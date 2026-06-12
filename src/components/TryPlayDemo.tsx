"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  type Move, type Position, simulateBattle,
  GRID_SIZE, TOTAL_MOVES, PLAYER2_START,
  MOVE_UP, MOVE_DOWN, MOVE_LEFT, MOVE_RIGHT,
} from "@/lib/move-encoding";
import { MoveInput } from "@/components/MoveInput";
import { BattleViewer } from "@/components/BattleViewer";

type Phase = "pick-moves" | "battle" | "result";

/** Generate 10 valid AI moves - only picks directions that don't hit walls (mirrors contract validation). */
function generateAIMoves(): Move[] {
  const moves: Move[] = [];
  let pos: Position = { ...PLAYER2_START };
  for (let i = 0; i < TOTAL_MOVES; i++) {
    const valid: Move[] = [];
    if (pos.y > 0) valid.push(MOVE_UP);
    if (pos.y < GRID_SIZE - 1) valid.push(MOVE_DOWN);
    if (pos.x > 0) valid.push(MOVE_LEFT);
    if (pos.x < GRID_SIZE - 1) valid.push(MOVE_RIGHT);
    const move = valid[Math.floor(Math.random() * valid.length)];
    moves.push(move);
    if (move === MOVE_UP) pos = { x: pos.x, y: pos.y - 1 };
    else if (move === MOVE_DOWN) pos = { x: pos.x, y: pos.y + 1 };
    else if (move === MOVE_LEFT) pos = { x: pos.x - 1, y: pos.y };
    else if (move === MOVE_RIGHT) pos = { x: pos.x + 1, y: pos.y };
  }
  return moves;
}

export function TryPlayDemo() {
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>("pick-moves");
  const [playerMoves, setPlayerMoves] = useState<Move[]>([]);
  const [aiMoves, setAIMoves] = useState<Move[]>([]);
  const [winnerTurn, setWinnerTurn] = useState(0);
  const [coinFlipWinner, setCoinFlipWinner] = useState<1 | 2>(1);
  const contentRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    if (contentRef.current) {
      setHeight(contentRef.current.scrollHeight);
    }
  }, [open, phase]);

  const handleConfirmMoves = useCallback((moves: number[]) => {
    const pm = moves as Move[];
    const am = generateAIMoves();
    const wt = simulateBattle(pm, am);
    const cfw: 1 | 2 = Math.random() < 0.5 ? 1 : 2;

    setPlayerMoves(pm);
    setAIMoves(am);
    setWinnerTurn(wt);
    setCoinFlipWinner(cfw);
    setPhase("battle");
  }, []);

  const handlePlayAgain = useCallback(() => {
    setPhase("pick-moves");
    setPlayerMoves([]);
    setAIMoves([]);
    setWinnerTurn(0);
  }, []);

  const handleCancel = useCallback(() => {
    setOpen(false);
    setPhase("pick-moves");
    setPlayerMoves([]);
    setAIMoves([]);
  }, []);

  return (
    <div className="w-full max-w-2xl mx-auto">
      <button
        type="button"
        onClick={() => {
          if (open) {
            setOpen(false);
            setPhase("pick-moves");
            setPlayerMoves([]);
            setAIMoves([]);
          } else {
            setOpen(true);
          }
        }}
        className="btn-retro btn-retro-gold w-full text-[10px] sm:text-xs py-3 sm:py-4 min-h-[48px] tracking-widest"
      >
        {open ? "CLOSE DEMO" : "TRY A BATTLE"}
      </button>

      <div
        className="overflow-hidden transition-all duration-500 ease-in-out"
        style={{ maxHeight: open ? `${height}px` : "0px" }}
      >
        <div ref={contentRef} className="panel-bevel p-4 sm:p-6 mt-3 space-y-4">
          {phase === "pick-moves" && (
            <>
              <p className="text-[8px] sm:text-[9px] text-[var(--text-muted)] uppercase text-center leading-relaxed">
                Pick your 10 moves on the grid, then watch the battle replay against a random AI opponent.
              </p>
              <MoveInput
                isPlayer1={true}
                onConfirm={handleConfirmMoves}
                onCancel={handleCancel}
              />
            </>
          )}

          {(phase === "battle" || phase === "result") && (
            <div className="space-y-4">
              <BattleViewer
                player1Moves={playerMoves}
                player2Moves={aiMoves}
                winnerTurn={winnerTurn}
                coinFlipWinner={coinFlipWinner}
                cock1Id={0n}
                cock2Id={1n}
              />
              <div className="flex justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handlePlayAgain}
                  className="btn-retro btn-retro-gold text-[10px] min-h-[44px] px-6"
                >
                  PLAY AGAIN
                </button>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="text-[9px] font-black text-[var(--text-muted)] uppercase border-2 border-[var(--text-muted)] px-4 py-2 hover:border-white hover:text-white transition-colors"
                >
                  CLOSE
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
