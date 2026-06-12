"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Move, TOTAL_MOVES, movesToPath, movesMadeForTurn, GRID_SIZE, Position, MOVE_UP, MOVE_DOWN, MOVE_LEFT, MOVE_RIGHT } from "@/lib/move-encoding";
import { NO_COLLISION_TURN } from "@/config/contracts";
import { useCockImage } from "@/hooks/useCockImage";
import { useCockName, truncateName } from "@/hooks/useCockName";

/* ═══════════════════════════════════════════════════════════
   PIXEL ART ROOSTER SPRITES - pure CSS div grids (9×9)
   ═══════════════════════════════════════════════════════════ */

const P1_PALETTE = ["transparent", "#1a1a1a", "#d43030", "#b02020", "#f5a623", "#ff3e3e", "#ffffff", "#c87830", "#8b1a1a"];
const P2_PALETTE = ["transparent", "#1a1a1a", "#3080d4", "#2060b0", "#f5a623", "#00a2ff", "#ffffff", "#c87830", "#1a3a8b"];

const ROOSTER_RIGHT: number[][] = [
  [0, 0, 0, 0, 0, 5, 5, 0, 0],
  [0, 0, 0, 0, 5, 5, 5, 5, 0],
  [0, 0, 0, 1, 2, 2, 6, 1, 0],
  [0, 0, 1, 2, 2, 2, 2, 4, 4],
  [0, 8, 1, 3, 2, 2, 2, 1, 0],
  [8, 8, 0, 1, 3, 2, 1, 0, 0],
  [0, 8, 0, 0, 1, 2, 1, 0, 0],
  [0, 0, 0, 0, 7, 0, 7, 0, 0],
  [0, 0, 0, 7, 7, 0, 7, 7, 0],
];
const ROOSTER_LEFT: number[][] = ROOSTER_RIGHT.map((row) => [...row].reverse());
const ROOSTER_RIGHT_WALK: number[][] = [
  [0, 0, 0, 0, 0, 5, 5, 0, 0],
  [0, 0, 0, 0, 5, 5, 5, 5, 0],
  [0, 0, 0, 1, 2, 2, 6, 1, 0],
  [0, 0, 1, 2, 2, 2, 2, 4, 4],
  [0, 8, 1, 3, 2, 2, 2, 1, 0],
  [8, 8, 0, 1, 3, 2, 1, 0, 0],
  [0, 8, 0, 0, 1, 2, 1, 0, 0],
  [0, 0, 0, 7, 0, 0, 0, 7, 0],
  [0, 0, 7, 7, 0, 0, 0, 7, 7],
];
const ROOSTER_LEFT_WALK: number[][] = ROOSTER_RIGHT_WALK.map((row) => [...row].reverse());

function getDirection(prev: Position, curr: Position): "left" | "right" {
  if (curr.x < prev.x) return "left";
  if (curr.x > prev.x) return "right";
  return "right";
}

function getMoveArrow(move: Move): string {
  if (move === MOVE_UP) return "↑";
  if (move === MOVE_DOWN) return "↓";
  if (move === MOVE_LEFT) return "←";
  if (move === MOVE_RIGHT) return "→";
  return "";
}

function getMoveArrowSrc(move: Move): string {
  if (move === MOVE_UP) return "/img/arrow-up.png";
  if (move === MOVE_DOWN) return "/img/arrow-down.png";
  if (move === MOVE_LEFT) return "/img/arrow-left.png";
  if (move === MOVE_RIGHT) return "/img/arrow-right.png";
  return "";
}

function PixelRooster({
  palette,
  facing,
  walkFrame,
  size = 36,
  isWinner = false,
  isKO = false,
}: {
  palette: string[];
  facing: "left" | "right";
  walkFrame: boolean;
  size?: number;
  isWinner?: boolean;
  isKO?: boolean;
}) {
  let sprite: number[][];
  if (facing === "right") {
    sprite = walkFrame ? ROOSTER_RIGHT_WALK : ROOSTER_RIGHT;
  } else {
    sprite = walkFrame ? ROOSTER_LEFT_WALK : ROOSTER_LEFT;
  }
  const cellSize = size / 9;
  return (
    <div
      className="relative"
      style={{
        width: size,
        height: size,
        filter: isWinner
          ? "drop-shadow(0 0 3px #ffcc00) drop-shadow(0 0 5px rgba(255,204,0,0.4))"
          : isKO
            ? "brightness(0.5) grayscale(0.5)"
            : "none",
        transition: "filter 0.3s",
      }}
    >
      {sprite.map((row, y) =>
        row.map((c, x) =>
          c === 0 ? null : (
            <div
              key={`${y}-${x}`}
              style={{
                position: "absolute",
                left: x * cellSize,
                top: y * cellSize,
                width: cellSize + 0.5,
                height: cellSize + 0.5,
                backgroundColor: palette[c] ?? "transparent",
              }}
            />
          ),
        ),
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   CINEMATIC OVERLAY - big announcements
   ═══════════════════════════════════════════════════════════ */

function CinematicOverlay({ text, subtext, color = "var(--accent-gold)" }: { text: string; subtext?: string; color?: string }) {
  return (
    <div
      className="z-30 flex flex-col items-center justify-center bg-black/80 animate-cinematic-in pointer-events-none text-center"
      style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
    >
      <span
        className="header-arcade italic text-lg sm:text-2xl md:text-3xl tracking-wide text-center px-2 leading-tight"
        style={{ color, WebkitTextStroke: "2px #000" }}
      >
        {text}
      </span>
      {subtext && (
        <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-[0.3em] text-[var(--text-secondary)] mt-2">
          {subtext}
        </span>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   IMPACT + COIN FLIP EFFECTS
   ═══════════════════════════════════════════════════════════ */

function ImpactSplash({ size = 64 }: { size?: number }) {
  const particles = useMemo(() => {
    const pts: { x: number; y: number; w: number; color: string; delay: number }[] = [];
    for (let i = 0; i < 24; i++) {
      const angle = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.6;
      const dist = 6 + Math.random() * (size / 2.2);
      pts.push({
        x: Math.cos(angle) * dist + size / 2,
        y: Math.sin(angle) * dist + size / 2,
        w: 3 + Math.random() * 5,
        color: i % 4 === 0 ? "#ff3e3e" : i % 4 === 1 ? "#b30000" : i % 4 === 2 ? "#ff0000" : "#8b0000",
        delay: Math.random() * 0.15,
      });
    }
    return pts;
  }, [size]);

  return (
    <div
      className="absolute inset-0 pointer-events-none animate-impact-fade z-20"
      style={{ width: size, height: size }}
    >
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-10 h-10 bg-white/90 rounded-full" style={{ filter: "blur(8px)" }} />
      </div>
      {particles.map((p, i) => (
        <div
          key={i}
          className="absolute"
          style={{
            left: p.x - p.w / 2,
            top: p.y - p.w / 2,
            width: p.w,
            height: p.w,
            backgroundColor: p.color,
            animationDelay: `${p.delay}s`,
          }}
        />
      ))}
    </div>
  );
}

function CoinFlipOverlay({ winnerLabel }: { winnerLabel: string }) {
  const [showWinner, setShowWinner] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShowWinner(true), 1800);
    return () => clearTimeout(t);
  }, []);
  return (
    <div
      className="z-30 flex flex-col items-center justify-center bg-black/85 pointer-events-none animate-cinematic-in text-center"
      style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
    >
      <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-[0.2em] text-[var(--text-secondary)] mb-3">
        NO COLLISION
      </span>
      <div className="coinflip-overlay-coin mb-3">
        <div className="coinflip-overlay-inner">
          <div className="coinflip-face coinflip-front">
            <span className="text-2xl sm:text-3xl font-black text-[var(--accent-gold)]">&#9733;</span>
          </div>
          <div className="coinflip-face coinflip-back">
            <span className="text-2xl sm:text-3xl font-black text-[var(--text-muted)]">?</span>
          </div>
        </div>
      </div>
      <span className="header-arcade italic text-lg sm:text-xl text-[var(--accent-gold)] tracking-wide">
        COIN FLIP
      </span>
      {showWinner && (
        <span className="header-arcade italic text-base sm:text-lg text-white mt-2 animate-fade-in">
          {winnerLabel} WINS!
        </span>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   DIRECTION ARROW OVERLAY - shown briefly before each move
   ═══════════════════════════════════════════════════════════ */

function MoveArrow({ move, isP1 }: { move: Move; isP1: boolean }) {
  const arrowSrc = getMoveArrowSrc(move);
  const tint = isP1 ? "drop-shadow(0 0 6px rgba(212,48,48,0.8))" : "drop-shadow(0 0 6px rgba(48,128,212,0.8))";
  return (
    <div
      className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none animate-arrow-pulse"
    >
      <img
        src={arrowSrc}
        alt={getMoveArrow(move)}
        className="w-6 h-6 sm:w-8 sm:h-8 image-pixelated object-contain"
        style={{ filter: tint }}
      />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════ */

const TURN_COUNT = TOTAL_MOVES * 2;

type Phase = "intro" | "playing" | "coinflip" | "ko" | "result";

export function BattleViewer({
  player1Moves,
  player2Moves,
  winnerTurn,
  cock1Id,
  cock2Id,
  coinFlipWinner,
}: {
  player1Moves: Move[];
  player2Moves: Move[];
  winnerTurn: number;
  cock1Id?: bigint;
  cock2Id?: bigint;
  /** Which player won the coin flip (1 or 2). Only used when winnerTurn === NO_COLLISION_TURN. */
  coinFlipWinner?: 1 | 2;
}) {
  const [phase, setPhase] = useState<Phase>("intro");
  const [turn, setTurn] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [walkFrame, setWalkFrame] = useState(false);
  const [showImpact, setShowImpact] = useState(false);
  const [shaking, setShaking] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const maxTurn =
    winnerTurn === NO_COLLISION_TURN
      ? TURN_COUNT - 1
      : Math.min(winnerTurn, TURN_COUNT - 1);

  // NFT portraits + names
  const { imageUrl: cock1Img } = useCockImage(cock1Id);
  const { imageUrl: cock2Img } = useCockImage(cock2Id);
  const cock1Name = useCockName(cock1Id);
  const cock2Name = useCockName(cock2Id);

  const p1Label = cock1Name
    ? truncateName(cock1Name, 6)
    : cock1Id ? `#${String(cock1Id)}` : "P1";
  const p2Label = cock2Name
    ? truncateName(cock2Name, 6)
    : cock2Id ? `#${String(cock2Id)}` : "P2";

  const p1Path = useMemo(() => movesToPath(player1Moves, true), [player1Moves]);
  const p2Path = useMemo(() => movesToPath(player2Moves, false), [player2Moves]);

  const collisionPos = useMemo(() => {
    if (winnerTurn === NO_COLLISION_TURN || winnerTurn < 0) return null;
    const p1Idx = movesMadeForTurn(winnerTurn, true);
    const p2Idx = movesMadeForTurn(winnerTurn, false);
    const p1 = p1Path[p1Idx];
    const p2 = p2Path[p2Idx];
    if (p1 && p2 && p1.x === p2.x && p1.y === p2.y) return p1;
    if (winnerTurn % 2 === 0) return p1Path[p1Idx];
    return p2Path[p2Idx];
  }, [p1Path, p2Path, winnerTurn]);

  const winnerIsP1 = winnerTurn !== NO_COLLISION_TURN
    ? winnerTurn % 2 === 0
    : coinFlipWinner === 1 ? true : coinFlipWinner === 2 ? false : null;
  const winnerLabel = winnerIsP1 === true ? p1Label : p2Label;
  const isCoinFlip = winnerTurn === NO_COLLISION_TURN;

  // Per-player turn counts
  const effectiveTurn = Math.max(0, turn);
  const p1TurnCount = movesMadeForTurn(effectiveTurn, true);
  const p2TurnCount = movesMadeForTurn(effectiveTurn, false);

  // Current move being played (for arrow display)
  const currentMoveIsP1 = effectiveTurn % 2 === 0;
  const currentMoveIdx = currentMoveIsP1
    ? Math.floor(effectiveTurn / 2)
    : Math.floor((effectiveTurn - 1) / 2);
  const currentMove = currentMoveIsP1
    ? player1Moves[currentMoveIdx]
    : player2Moves[currentMoveIdx];

  // Auto-start: show "BATTLE START!" then begin
  useEffect(() => {
    const t1 = setTimeout(() => {
      setPhase("playing");
      setTurn(0);
      setPlaying(true);
    }, 1500);
    return () => clearTimeout(t1);
  }, []);

  // Walk frame toggle
  useEffect(() => {
    if (!playing) return;
    const iv = setInterval(() => setWalkFrame((w) => !w), 350);
    return () => clearInterval(iv);
  }, [playing]);

  // Arrow preview state - shows on NEXT move's destination BEFORE cock moves there
  const [arrowTarget, setArrowTarget] = useState<{ x: number; y: number; isP1: boolean; move: Move } | null>(null);

  // Unified playback: [see position 400ms] → [arrow on next dest 800ms] → [advance turn]
  useEffect(() => {
    if (!playing || turn < 0 || phase !== "playing") return;

    // End of battle
    if (turn >= maxTurn) {
      setPlaying(false);
      setArrowTarget(null);
      if (winnerTurn !== NO_COLLISION_TURN) {
        setPhase("ko");
        setShowImpact(true);
        setShaking(true);
        setTimeout(() => setShaking(false), 500);
        setTimeout(() => setShowImpact(false), 1500);
        setTimeout(() => setPhase("result"), 2500);
      } else {
        setPhase("coinflip");
        setTimeout(() => setPhase("result"), 2500);
      }
      return;
    }

    // Calculate where the NEXT turn's move will land
    // (cock is at current position; arrow previews the upcoming destination)
    const nextTurn = turn + 1;
    const isP1Next = nextTurn % 2 === 0;
    const moveIdx = isP1Next ? Math.floor(nextTurn / 2) : Math.floor((nextTurn - 1) / 2);
    const move = isP1Next ? player1Moves[moveIdx] : player2Moves[moveIdx];
    // Where is the mover right now?
    const p1NowIdx = movesMadeForTurn(turn, true);
    const p2NowIdx = movesMadeForTurn(turn, false);
    const pos = isP1Next ? p1Path[p1NowIdx] : p2Path[p2NowIdx];

    if (move !== undefined && pos) {
      let destX = pos.x;
      let destY = pos.y;
      if (move === MOVE_UP) destY = Math.max(0, pos.y - 1);
      else if (move === MOVE_DOWN) destY = Math.min(GRID_SIZE - 1, pos.y + 1);
      else if (move === MOVE_LEFT) destX = Math.max(0, pos.x - 1);
      else if (move === MOVE_RIGHT) destX = Math.min(GRID_SIZE - 1, pos.x + 1);

      // Phase 1: See current position (400ms)
      // Phase 2: Arrow appears on destination (800ms)
      // Phase 3: Turn advances - cock moves to that cell
      const showArrow = setTimeout(() => {
        setArrowTarget({ x: destX, y: destY, isP1: isP1Next, move });
      }, 400);

      const advanceTurn = setTimeout(() => {
        setArrowTarget(null);
        setTurn((t) => t + 1);
      }, 1200); // 400 + 800

      return () => {
        clearTimeout(showArrow);
        clearTimeout(advanceTurn);
      };
    } else {
      // No valid move - just advance
      const timer = setTimeout(() => setTurn((t) => t + 1), 600);
      return () => clearTimeout(timer);
    }
  }, [playing, turn, phase, maxTurn, winnerTurn, player1Moves, player2Moves, p1Path, p2Path]);

  const p1Idx = movesMadeForTurn(effectiveTurn, true);
  const p2Idx = movesMadeForTurn(effectiveTurn, false);
  const p1Pos = p1Path[p1Idx];
  const p2Pos = p2Path[p2Idx];

  const p1PrevIdx = Math.max(0, p1Idx - 1);
  const p2PrevIdx = Math.max(0, p2Idx - 1);
  const p1Facing = p1Idx > 0 ? getDirection(p1Path[p1PrevIdx], p1Pos) : "right";
  const p2Facing = p2Idx > 0 ? getDirection(p2Path[p2PrevIdx], p2Pos) : "left";

  const isFinished = phase === "result";
  const isCollisionTurn = winnerTurn !== NO_COLLISION_TURN && turn >= winnerTurn;

  const restart = useCallback(() => {
    setPhase("intro");
    setTurn(-1);
    setPlaying(false);
    setShowImpact(false);
    setShaking(false);
    setWalkFrame(false);
    setArrowTarget(null);
    setTimeout(() => {
      setPhase("playing");
      setTurn(0);
      setPlaying(true);
    }, 1500);
  }, []);

  const cellPx = "clamp(48px, 16vw, 72px)";

  return (
    <div className="space-y-3">
      {/* ─── Top bar: Portraits + Per-player turns ─── */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* P1 portrait + turn count */}
        <FighterPortrait
          img={cock1Img}
          label={p1Label}
          palette={P1_PALETTE}
          isWinner={isFinished && winnerIsP1 === true}
          side="left"
          turnCount={p1TurnCount}
          totalTurns={TOTAL_MOVES}
          isActive={phase === "playing" && currentMoveIsP1}
        />

        {/* Center: phase-dependent display */}
        <div className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
          {isFinished ? (
            isCoinFlip ? (
              <div className="flex flex-col items-center gap-1 animate-fade-in">
                <span className="text-[10px] font-black text-[var(--accent-gold)] uppercase tracking-wider">
                  COIN FLIP
                </span>
                <span className="text-[9px] font-black text-white uppercase">
                  {winnerLabel} WINS!
                </span>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1 animate-fade-in">
                <img src="/img/victory-banner.png" alt="WINNER" className="w-36 h-12 sm:w-48 sm:h-14 image-pixelated object-contain" />
                <span className="text-[9px] font-black text-[var(--accent-gold)] uppercase tracking-wider">
                  {winnerLabel} WINS!
                </span>
              </div>
            )
          ) : phase === "coinflip" ? (
            <div className="flex flex-col items-center gap-0.5 animate-fade-in">
              <span className="text-[10px] font-black text-[var(--accent-gold)] uppercase tracking-wider animate-pulse">
                COIN FLIP...
              </span>
            </div>
          ) : phase === "ko" ? (
            <div className="flex flex-col items-center gap-1 animate-fade-in">
              <img src="/img/ko-stamp.png" alt="K.O." className="w-12 h-12 sm:w-16 sm:h-16 image-pixelated object-contain animate-pulse" />
            </div>
          ) : phase === "playing" ? (
            <div className="flex flex-col items-center gap-0.5">
              <span className="text-[10px] sm:text-[11px] font-black text-white uppercase tracking-wider">
                ROUND {Math.min(effectiveTurn, maxTurn) + 1}
              </span>
              <span className="text-[8px] font-black text-[var(--text-muted)] uppercase">
                {currentMoveIsP1 ? p1Label : p2Label}&apos;S MOVE
              </span>
            </div>
          ) : null}

          {/* Controls */}
          <div className="flex items-center gap-1.5">
            {phase === "playing" && (
              <button
                type="button"
                className="btn-retro min-h-[28px] px-2.5 py-0.5 text-[7px]"
                style={{ backgroundColor: "var(--accent-red)" }}
                onClick={() => setPlaying((v) => !v)}
              >
                {playing ? "PAUSE" : "PLAY"}
              </button>
            )}
            {isFinished && (
              <button
                type="button"
                className="btn-retro btn-retro-gold min-h-[28px] px-3 py-0.5 text-[8px]"
                onClick={restart}
              >
                REPLAY
              </button>
            )}
          </div>
        </div>

        {/* P2 portrait + turn count */}
        <FighterPortrait
          img={cock2Img}
          label={p2Label}
          palette={P2_PALETTE}
          isWinner={isFinished && winnerIsP1 === false}
          side="right"
          turnCount={p2TurnCount}
          totalTurns={TOTAL_MOVES}
          isActive={phase === "playing" && !currentMoveIsP1}
        />
      </div>

      {/* ─── Arena Wrapper - atmospheric stadium feel ─── */}
      <div
        className="relative overflow-hidden"
        style={{
          background: "radial-gradient(ellipse 80% 70% at 50% 30%, #1a0c04 0%, #0a0402 50%, #020100 100%)",
          padding: "clamp(8px, 3vw, 16px)",
          borderRadius: "2px",
        }}
      >
        {/* Overhead spotlight cone */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: "conic-gradient(from 180deg at 50% -10%, transparent 30%, rgba(255,180,40,0.04) 44%, rgba(255,200,60,0.08) 50%, rgba(255,180,40,0.04) 56%, transparent 70%)",
          }}
          aria-hidden
        />
        {/* Red side glow (P1 - left) */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: "radial-gradient(ellipse 40% 80% at 0% 50%, rgba(255,62,62,0.08) 0%, transparent 70%)",
          }}
          aria-hidden
        />
        {/* Blue side glow (P2 - right) */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: "radial-gradient(ellipse 40% 80% at 100% 50%, rgba(0,162,255,0.08) 0%, transparent 70%)",
          }}
          aria-hidden
        />

        {/* ─── Battle Grid (arena ring) ─── */}
        <div
          ref={gridRef}
          className={`relative overflow-hidden ${shaking ? "animate-battle-shake" : ""}`}
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${GRID_SIZE}, ${cellPx})`,
            gridTemplateRows: `repeat(${GRID_SIZE}, ${cellPx})`,
            gap: "2px",
            width: "fit-content",
            margin: "0 auto",
            padding: "4px",
            /* Arena floor texture under semi-transparent vignette */
            backgroundImage: "radial-gradient(ellipse 70% 60% at 50% 45%, rgba(48,32,14,0.7) 0%, rgba(32,16,8,0.7) 40%, rgba(18,10,4,0.85) 70%, rgba(8,4,2,0.95) 100%), url(/img/arena-floor.png)",
            backgroundSize: "100% 100%, 100% 100%",
            backgroundRepeat: "no-repeat, no-repeat",
            /* Rope border: triple-layer golden-brown ring ropes */
            border: "3px solid #8b6914",
            boxShadow: `
              inset 0 0 80px rgba(255, 140, 20, 0.1),
              inset 40px 0 60px rgba(255, 62, 62, 0.05),
              inset -40px 0 60px rgba(0, 162, 255, 0.05),
              0 0 0 2px #000,
              0 0 0 5px #5a3a08,
              0 0 0 7px #000,
              0 0 0 9px #3a2408,
              0 0 30px rgba(0,0,0,0.6)
            `,
          }}
        >
          {/* Corner posts - red (P1) and blue (P2) ring corners */}
          <div className="absolute top-0 left-0 w-3 h-3 sm:w-4 sm:h-4 bg-[var(--accent-red)] border border-black z-20" style={{ boxShadow: "0 0 6px rgba(255,62,62,0.6)" }} />
          <div className="absolute top-0 right-0 w-3 h-3 sm:w-4 sm:h-4 bg-[var(--accent-blue)] border border-black z-20" style={{ boxShadow: "0 0 6px rgba(0,162,255,0.6)" }} />
          <div className="absolute bottom-0 left-0 w-3 h-3 sm:w-4 sm:h-4 bg-[var(--accent-red)] border border-black z-20" style={{ boxShadow: "0 0 6px rgba(255,62,62,0.6)" }} />
          <div className="absolute bottom-0 right-0 w-3 h-3 sm:w-4 sm:h-4 bg-[var(--accent-blue)] border border-black z-20" style={{ boxShadow: "0 0 6px rgba(0,162,255,0.6)" }} />

          {/* Center ring circle - subtle dashed circle in the middle */}
          <div
            className="absolute z-[1] pointer-events-none rounded-full"
            style={{
              width: "55%",
              height: "55%",
              top: "22.5%",
              left: "22.5%",
              border: "1px dashed rgba(255, 200, 60, 0.12)",
              boxShadow: "0 0 20px rgba(255, 180, 40, 0.04)",
            }}
          />

          {/* Cinematic intro overlay */}
          {phase === "intro" && (
            <CinematicOverlay text="BATTLE START!" subtext={`${p1Label} VS ${p2Label}`} />
          )}

          {/* KO overlay */}
          {phase === "ko" && !isCoinFlip && (
            <div
              className="z-30 flex items-center justify-center bg-black/80 animate-cinematic-in pointer-events-none"
              style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
            >
              <img src="/img/ko-stamp.png" alt="K.O.!" className="w-24 h-24 sm:w-32 sm:h-32 image-pixelated object-contain animate-ko-slam" />
            </div>
          )}

          {/* Coin flip overlay */}
          {phase === "coinflip" && isCoinFlip && (
            <CoinFlipOverlay winnerLabel={winnerLabel} />
          )}

          {/* Grid cells */}
          {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, i) => {
            const x = i % GRID_SIZE;
            const y = Math.floor(i / GRID_SIZE);
            const isP1 = p1Pos?.x === x && p1Pos?.y === y;
            const isP2 = p2Pos?.x === x && p2Pos?.y === y;
            const isCollision = isCollisionTurn && collisionPos?.x === x && collisionPos?.y === y;
            const both = isP1 && isP2;

            // Show arrow on the DESTINATION cell the cock is about to move INTO
            const isArrowCell = arrowTarget && arrowTarget.x === x && arrowTarget.y === y;

            // Distance from center for spotlight falloff
            const cx = (GRID_SIZE - 1) / 2;
            const cy = (GRID_SIZE - 1) / 2;
            const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
            const maxDist = Math.sqrt(cx ** 2 + cy ** 2);
            const spotlightIntensity = 1 - (dist / maxDist) * 0.6;
            // Side-based color tint: left = red (P1), right = blue (P2)
            const sideRatio = x / (GRID_SIZE - 1); // 0 = left, 1 = right
            const redTint = (1 - sideRatio) * 0.04;
            const blueTint = sideRatio * 0.04;
            // Edge cells get darker + thicker border
            const isEdge = x === 0 || x === GRID_SIZE - 1 || y === 0 || y === GRID_SIZE - 1;
            const isCorner = (x === 0 || x === GRID_SIZE - 1) && (y === 0 || y === GRID_SIZE - 1);

            return (
              <div
                key={i}
                className={`relative flex items-center justify-center ${
                  isCollision
                    ? "shadow-[inset_0_0_16px_rgba(255,0,0,0.4)]"
                    : ""
                }`}
                style={{
                  transition: "background-color 0.2s",
                  border: isCorner
                    ? "1px solid rgba(139, 105, 20, 0.3)"
                    : isEdge
                      ? "1px solid #2a1c0c"
                      : "1px solid rgba(40, 28, 12, 0.5)",
                  backgroundColor: isCollision
                    ? "#3a0800"
                    : `rgba(${Math.round(34 * spotlightIntensity + 6 + redTint * 200)}, ${Math.round(22 * spotlightIntensity + 4)}, ${Math.round(10 * spotlightIntensity + 2 + blueTint * 80)}, 0.55)`,
                  backgroundImage: isCollision
                    ? "none"
                    : `radial-gradient(circle at 50% 50%, rgba(255, 180, 60, ${0.06 * spotlightIntensity}) 0%, transparent 70%)`,
                  backgroundSize: "100% 100%",
                  backgroundRepeat: "no-repeat",
                  boxShadow: isEdge
                    ? "inset 0 0 10px rgba(0,0,0,0.5)"
                    : `inset 0 0 4px rgba(0,0,0,0.15)`,
                }}
              >
                {/* Direction arrow - previews destination before cock moves */}
                {isArrowCell && <MoveArrow move={arrowTarget.move} isP1={arrowTarget.isP1} />}

                {both ? (
                  <div className="relative flex items-center justify-center w-full h-full">
                    <PixelRooster
                      palette={P1_PALETTE}
                      facing="right"
                      walkFrame={false}
                      size={32}
                      isWinner={winnerIsP1 === true}
                      isKO={winnerIsP1 === false}
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <PixelRooster
                        palette={P2_PALETTE}
                        facing="left"
                        walkFrame={false}
                        size={32}
                        isWinner={winnerIsP1 === false}
                        isKO={winnerIsP1 === true}
                      />
                    </div>
                    {showImpact && <ImpactSplash size={64} />}
                  </div>
                ) : isP1 ? (
                  <div className="transition-all duration-500 ease-in-out">
                    <PixelRooster
                      palette={P1_PALETTE}
                      facing={p1Facing}
                      walkFrame={playing ? walkFrame : false}
                      size={36}
                      isWinner={isFinished && winnerIsP1 === true}
                    />
                  </div>
                ) : isP2 ? (
                  <div className="transition-all duration-500 ease-in-out">
                    <PixelRooster
                      palette={P2_PALETTE}
                      facing={p2Facing}
                      walkFrame={playing ? walkFrame : false}
                      size={36}
                      isWinner={isFinished && winnerIsP1 === false}
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ─── Fighter Portrait with turn counter ─── */
function FighterPortrait({
  img,
  label,
  palette,
  isWinner,
  side,
  turnCount,
  totalTurns,
  isActive = false,
}: {
  img: string | null;
  label: string;
  palette: string[];
  isWinner: boolean;
  side: "left" | "right";
  turnCount: number;
  totalTurns: number;
  isActive?: boolean;
}) {
  const accentColor = side === "left" ? "var(--accent-red)" : "var(--accent-blue)";
  return (
    <div className={`flex flex-col items-center gap-1 shrink-0 ${side === "left" ? "fighter-enter-left" : "fighter-enter-right"}`}>
      <div
        className={`w-10 h-10 sm:w-12 sm:h-12 border-2 overflow-hidden flex items-center justify-center ${
          isWinner
            ? "border-[var(--accent-gold)] shadow-[0_0_8px_rgba(255,204,0,0.5)]"
            : isActive
              ? `shadow-[0_0_6px_rgba(255,255,255,0.2)]`
              : "border-[#333]"
        }`}
        style={{
          backgroundColor: palette[2] + "30",
          borderColor: isWinner ? "var(--accent-gold)" : isActive ? accentColor : "#333",
        }}
      >
        <img
          src={img ?? "/img/dead-cock.png"}
          alt={label}
          className="w-full h-full object-cover image-pixelated"
        />
      </div>
      <span
        className={`text-[7px] font-black uppercase truncate max-w-[60px] ${
          isWinner ? "text-[var(--accent-gold)]" : ""
        }`}
        style={{ color: isWinner ? "var(--accent-gold)" : accentColor }}
        title={label}
      >
        {label}
        {isWinner && " ★"}
      </span>
      {/* Per-player turn counter - health bar */}
      <div
        className="relative w-16 sm:w-20 h-3"
        style={{ backgroundImage: "url(/img/health-bar-frame.png)", backgroundSize: "100% 100%", backgroundRepeat: "no-repeat" }}
      >
        <div
          className="absolute top-[2px] left-[2px] bottom-[2px]"
          style={{
            width: `${totalTurns > 0 ? Math.round((turnCount / totalTurns) * 100) : 0}%`,
            maxWidth: "calc(100% - 4px)",
            backgroundColor: side === "left" ? "var(--accent-red)" : "var(--accent-blue)",
            transition: "width 0.4s ease-out",
          }}
        />
        <span className="absolute inset-0 flex items-center justify-center text-[6px] font-black text-white tabular-nums" style={{ textShadow: "0 0 2px #000" }}>
          {turnCount}/{totalTurns}
        </span>
      </div>
    </div>
  );
}
