"use client";

/**
 * Mint / Hatchery scene - backdrop + name input + lock-amount slider +
 * HATCH button. On success the player is dropped back into the coop with
 * the new cock as the active fighter.
 */
import { useEffect, useRef, useState } from "react";
import { BackdropHatchery } from "../backdrops/BackdropHatchery";
import { CockSprite } from "../CockSprite";
import { useMintCock, MIN_LOCK_MNT, isValidCockName } from "@/hooks/useMintCock";
import { useActiveCock } from "@/hooks/useActiveCock";
import { useGameState } from "@/hooks/useGameState";

export function SceneMint() {
  const { go } = useGameState();
  const { mint, isBusy, isSigning, isWaiting, isConnected, isWrongChain, validationError, txError, mintedTokenId } = useMintCock();
  const [name, setName] = useState("");
  const [lock, setLock] = useState<string>(MIN_LOCK_MNT);

  // On successful on-chain mint, play the egg-hatch sequence, THEN drop
  // the player into the coop with their new fighter active.
  if (mintedTokenId !== null) {
    return <HatchAnimation mintedTokenId={mintedTokenId} onDone={() => go("coop")} />;
  }

  const nameValid = isValidCockName(name.trim());
  const total = Number(lock) ? (Number(lock) * 1.01).toFixed(3) : "-";

  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0"><BackdropHatchery /></div>

      {/* Sun-burst headline at top — pushed below the floating CockCard on desktop */}
      <div className="absolute top-3 md:top-[80px] left-0 right-0 z-10 px-4 text-center">
        <p className="gs-scene-title text-[16px] sm:text-[20px] tracking-[0.3em]">
          HATCHERY
        </p>
        <p className="text-[7px] uppercase tracking-[0.3em] text-[var(--text-muted)] mt-1">
          Name a fighter • Lock its life-bond
        </p>
      </div>

      {/* Mint form dock at the bottom of the scene canvas. gs-scene-dock
          handles the responsive bottom offset so the form clears the
          floating ActionBar on desktop. */}
      <div className="absolute left-1/2 -translate-x-1/2 gs-scene-dock z-10 px-3 w-full max-w-sm">
        <div className="gs-panel p-3 space-y-2.5 backdrop-blur-sm">
          <div>
            <label className="block text-[8px] font-black uppercase tracking-[0.25em] text-[var(--accent-gold)] mb-1">
              Fighter name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value.replace(/[^A-Za-z0-9]/g, ""))}
              placeholder="alphanumeric only"
              maxLength={32}
              disabled={isBusy}
              className="gs-panel-inset w-full outline-none focus:border-[var(--accent-gold)] px-2 py-2 text-[11px] font-black uppercase tracking-wider text-[var(--text-primary)] disabled:opacity-50"
            />
          </div>
          <div>
            <label className="block text-[8px] font-black uppercase tracking-[0.25em] text-[var(--accent-gold)] mb-1">
              Lock-bond (MNT) • total {total}
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={lock}
                step="0.5"
                min={MIN_LOCK_MNT}
                onChange={(e) => setLock(e.target.value)}
                disabled={isBusy}
                className="gs-panel-inset flex-1 outline-none focus:border-[var(--accent-gold)] px-2 py-2 text-[11px] font-black text-[var(--text-primary)] disabled:opacity-50"
              />
              <span className="text-[8px] uppercase text-[var(--text-muted)] tracking-wider">min 5</span>
            </div>
          </div>

          {(validationError || txError) && (
            <p className="text-[8px] uppercase text-[var(--accent-red)] tracking-wider">
              {validationError ?? txError}
            </p>
          )}

          <button
            type="button"
            onClick={() => mint(name, lock)}
            disabled={isBusy || !nameValid || !isConnected}
            className="gs-btn gs-btn-gold w-full h-[48px] text-[12px]"
          >
            {!isConnected
              ? "CONNECT WALLET"
              : isWrongChain
                ? "WRONG NETWORK"
                : isSigning
                  ? "SIGN IN WALLET…"
                  : isWaiting
                    ? "HATCHING…"
                    : "HATCH"}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Egg-hatch celebration. Plays AFTER the mint is confirmed on-chain
 * (SceneMint only renders this once mintedTokenId is set). Four beats:
 *
 *   1. wobble  — a pixel egg shudders with anticipation (~1.5s)
 *   2. crack   — fracture lines snap across it, shake intensifies (~0.8s)
 *   3. burst   — white flash + shell shards fly outward (~0.6s)
 *   4. reveal  — the freshly-minted cock pops in with a bounce, its
 *                name + #id beneath it (~2s), then → coop
 *
 * The reveal uses the real sprite: useActiveCock auto-selects the
 * highest (just-minted) tokenId. If the chain read hasn't landed by
 * the reveal beat we hold on a glow until it does (hard cap so we
 * never trap the player here).
 */
function HatchAnimation({ mintedTokenId, onDone }: { mintedTokenId: bigint; onDone: () => void }) {
  type Beat = "wobble" | "crack" | "burst" | "reveal";
  const [beat, setBeat] = useState<Beat>("wobble");
  const { cock } = useActiveCock();
  const doneRef = useRef(false);

  // Beat timeline.
  useEffect(() => {
    const t1 = setTimeout(() => setBeat("crack"), 1500);
    const t2 = setTimeout(() => setBeat("burst"), 2300);
    const t3 = setTimeout(() => setBeat("reveal"), 2900);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, []);

  // Leave for the coop ~2s into the reveal (hard cap from mount = 6.5s
  // so a slow chain read never strands the player on this screen).
  useEffect(() => {
    if (beat !== "reveal") return;
    const t = setTimeout(() => { if (!doneRef.current) { doneRef.current = true; onDone(); } }, 2200);
    const hardCap = setTimeout(() => { if (!doneRef.current) { doneRef.current = true; onDone(); } }, 3600);
    return () => { clearTimeout(t); clearTimeout(hardCap); };
  }, [beat, onDone]);

  // The just-minted cock if the active-cock read has caught up.
  const hatched = cock && cock.tokenId === mintedTokenId ? cock : null;

  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0"><BackdropHatchery /></div>
      <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center gap-5">

        <div className="hatch-stage" aria-hidden>
          {/* Burst flash */}
          {(beat === "burst" || beat === "reveal") && <div className="hatch-flash" />}

          {/* Egg (wobble → crack → burst). Hidden once we reveal. */}
          {beat !== "reveal" && (
            <div className={`hatch-egg hatch-egg--${beat}`}>
              <svg width="96" height="120" viewBox="0 0 24 30" shapeRendering="crispEdges">
                {/* shell */}
                <rect x="8" y="2"  width="8"  height="2" fill="#f5e6c8" />
                <rect x="6" y="4"  width="12" height="2" fill="#f5e6c8" />
                <rect x="5" y="6"  width="14" height="4" fill="#f5e6c8" />
                <rect x="4" y="10" width="16" height="10" fill="#f5e6c8" />
                <rect x="5" y="20" width="14" height="4" fill="#f5e6c8" />
                <rect x="6" y="24" width="12" height="2" fill="#f5e6c8" />
                <rect x="8" y="26" width="8"  height="2" fill="#f5e6c8" />
                {/* shading */}
                <rect x="14" y="6"  width="4" height="18" fill="#e2cda0" />
                <rect x="6"  y="8"  width="3" height="3"  fill="#fff8e6" />
                {/* gold speckle */}
                <rect x="9"  y="12" width="2" height="2" fill="#ffcc00" />
                <rect x="13" y="17" width="2" height="2" fill="#ffcc00" />
                <rect x="8"  y="20" width="1" height="1" fill="#ffcc00" />
                {/* crack lines — only from the crack beat on */}
                {(beat === "crack" || beat === "burst") && (
                  <g fill="#3a2a00">
                    <rect x="11" y="6"  width="1" height="3" />
                    <rect x="12" y="9"  width="1" height="2" />
                    <rect x="10" y="11" width="1" height="3" />
                    <rect x="12" y="14" width="1" height="3" />
                    <rect x="11" y="17" width="1" height="3" />
                    <rect x="13" y="20" width="1" height="3" />
                  </g>
                )}
              </svg>
              {/* shell shards on burst */}
              {beat === "burst" && (
                <>
                  <span className="shard shard-1" />
                  <span className="shard shard-2" />
                  <span className="shard shard-3" />
                  <span className="shard shard-4" />
                  <span className="shard shard-5" />
                  <span className="shard shard-6" />
                </>
              )}
            </div>
          )}

          {/* Reveal: the real hatched cock (or a glow while the read lands) */}
          {beat === "reveal" && (
            <div className="hatch-reveal">
              {hatched ? (
                <div className="hatch-cock">
                  <CockSprite seed={hatched.seed} tokenId={hatched.tokenId} size={140} mode="win" />
                </div>
              ) : (
                <div className="hatch-cock hatch-cock--pending" />
              )}
              {/* sparkle ring */}
              <span className="spark spark-1">✦</span>
              <span className="spark spark-2">✧</span>
              <span className="spark spark-3">✦</span>
              <span className="spark spark-4">✧</span>
            </div>
          )}
        </div>

        <div className="text-center space-y-1">
          <p className="gs-scene-title text-[18px] tracking-[0.3em]">
            {beat === "reveal" ? "Hatched!" : beat === "burst" ? "Crack!" : "Hatching…"}
          </p>
          <p className="text-[9px] uppercase text-[var(--accent-gold)] tracking-widest font-black">
            {hatched ? `${hatched.name || `#${mintedTokenId}`} · #${mintedTokenId.toString()}` : `#${mintedTokenId.toString()}`}
          </p>
          {beat === "reveal" && (
            <p className="text-[8px] uppercase text-[var(--text-muted)] tracking-widest">
              Taking it to the coop…
            </p>
          )}
        </div>
      </div>

      <style jsx>{`
        .hatch-stage {
          position: relative;
          width: 160px;
          height: 160px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .hatch-flash {
          position: absolute;
          inset: -60px;
          background: radial-gradient(circle, rgba(255,255,255,0.9) 0%, rgba(255,204,0,0.4) 35%, transparent 70%);
          animation: hatch-flash 0.6s ease-out forwards;
          pointer-events: none;
        }
        @keyframes hatch-flash {
          0% { opacity: 0; transform: scale(0.3); }
          25% { opacity: 1; transform: scale(1.1); }
          100% { opacity: 0; transform: scale(1.4); }
        }
        .hatch-egg { position: relative; filter: drop-shadow(0 6px 0 rgba(0,0,0,0.5)); }
        .hatch-egg--wobble { animation: hatch-wobble 0.6s ease-in-out infinite; }
        .hatch-egg--crack  { animation: hatch-shake 0.12s linear infinite; }
        .hatch-egg--burst  { animation: hatch-pop 0.4s ease-out forwards; }
        @keyframes hatch-wobble {
          0%,100% { transform: rotate(-6deg); }
          50% { transform: rotate(6deg); }
        }
        @keyframes hatch-shake {
          0%,100% { transform: translate(0,0) rotate(0); }
          25% { transform: translate(-3px,1px) rotate(-3deg); }
          75% { transform: translate(3px,-1px) rotate(3deg); }
        }
        @keyframes hatch-pop {
          0% { transform: scale(1); opacity: 1; }
          40% { transform: scale(1.25); opacity: 1; }
          100% { transform: scale(0.2); opacity: 0; }
        }
        .shard {
          position: absolute;
          top: 50%; left: 50%;
          width: 7px; height: 7px;
          background: #f5e6c8;
          border: 1px solid #3a2a00;
          pointer-events: none;
          animation: shard-fly 0.6s ease-out forwards;
        }
        .shard-1 { --tx: -70px; --ty: -52px; }
        .shard-2 { --tx:  64px; --ty: -60px; }
        .shard-3 { --tx: -78px; --ty:  30px; }
        .shard-4 { --tx:  72px; --ty:  44px; }
        .shard-5 { --tx: -20px; --ty: -82px; }
        .shard-6 { --tx:  26px; --ty:  78px; }
        @keyframes shard-fly {
          0% { transform: translate(-50%,-50%) rotate(0); opacity: 1; }
          100% { transform: translate(calc(-50% + var(--tx)), calc(-50% + var(--ty))) rotate(220deg); opacity: 0; }
        }
        .hatch-reveal { position: relative; display: flex; align-items: center; justify-content: center; }
        .hatch-cock {
          width: 140px; height: 140px;
          animation: hatch-rise 0.7s cubic-bezier(0.2,1.4,0.4,1) forwards;
        }
        .hatch-cock--pending {
          border-radius: 50%;
          background: radial-gradient(circle, rgba(255,204,0,0.5), transparent 70%);
          animation: hatch-glow 1s ease-in-out infinite;
        }
        @keyframes hatch-rise {
          0% { transform: translateY(28px) scale(0.4); opacity: 0; }
          60% { transform: translateY(-6px) scale(1.08); opacity: 1; }
          100% { transform: translateY(0) scale(1); opacity: 1; }
        }
        @keyframes hatch-glow {
          0%,100% { opacity: 0.5; transform: scale(0.9); }
          50% { opacity: 1; transform: scale(1.05); }
        }
        .spark {
          position: absolute;
          color: #ffcc00;
          font-size: 16px;
          text-shadow: 0 0 8px rgba(255,204,0,0.8);
          animation: spark-pop 1.4s ease-out infinite;
          pointer-events: none;
        }
        .spark-1 { top: -6px;  left: 8px;   animation-delay: 0s; }
        .spark-2 { top: 10px;  right: -8px; animation-delay: 0.25s; }
        .spark-3 { bottom: -4px; left: 0;   animation-delay: 0.5s; }
        .spark-4 { top: 40%;   left: -14px; animation-delay: 0.75s; }
        @keyframes spark-pop {
          0% { opacity: 0; transform: scale(0.4); }
          40% { opacity: 1; transform: scale(1.1); }
          100% { opacity: 0; transform: scale(0.6); }
        }
        @media (prefers-reduced-motion: reduce) {
          .hatch-egg--wobble, .hatch-egg--crack, .hatch-flash, .shard, .spark, .hatch-cock { animation: none; }
        }
      `}</style>
    </div>
  );
}
