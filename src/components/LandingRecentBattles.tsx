"use client";

import Link from "next/link";
import { useChallenges, ChallengeState } from "@/hooks/useChallenges";
import { CockImage } from "@/components/CockImage";
import { CockNameLabel } from "@/components/CockNameLabel";
import { ScrollReveal } from "@/components/ScrollReveal";

function stateBadge(state: number) {
  switch (state) {
    case ChallengeState.HypePhase:
      return { label: "BETTING OPEN", color: "bg-[var(--accent-red)]", glow: "battle-glow-live" };
    case ChallengeState.Pending:
      return { label: "OPEN", color: "bg-[var(--accent-blue)]", glow: "battle-glow-open" };
    case ChallengeState.Accepted:
      return { label: "PREPARING", color: "bg-[var(--accent-gold)]", glow: "battle-glow-preparing" };
    case ChallengeState.Resolving:
      return { label: "REVEALING", color: "bg-[var(--accent-gold)]", glow: "" };
    case ChallengeState.Completed:
      return { label: "COMPLETE", color: "bg-[var(--text-muted)]", glow: "" };
    default:
      return { label: "UNKNOWN", color: "bg-[var(--text-muted)]", glow: "" };
  }
}

export function LandingRecentBattles() {
  const { challenges, hypePhase } = useChallenges();

  // Prioritize: betting-open battles first, then most recent
  const featured = [
    ...hypePhase.slice(0, 3),
    ...challenges.filter((c) => c.state !== ChallengeState.HypePhase).slice(0, 3),
  ].slice(0, 3);

  if (featured.length === 0) {
    return null;
  }

  return (
    <ScrollReveal animation="fade-up" delay={200}>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[8px] text-[var(--text-muted)] uppercase tracking-[0.35em]">Live Arena</p>
            <h2 className="text-lg sm:text-xl font-black uppercase italic text-white">RECENT BATTLES</h2>
          </div>
          <Link href="/arena" className="btn-retro min-h-[36px] px-4 py-2 text-[9px]">
            VIEW ALL
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {featured.map((c, i) => {
            const badge = stateBadge(c.state);
            // For completed battles, mark the burned cock so the card doesn't
            // pretend a dead fighter is alive.
            const isCompleted = c.state === ChallengeState.Completed;
            const isOpen = c.cock2Id === 0n;
            const cock1Burned = isCompleted && c.winner !== "0x0000000000000000000000000000000000000000" &&
              c.winner.toLowerCase() !== c.fighter1.toLowerCase();
            const cock2Burned = isCompleted && !isOpen && c.winner !== "0x0000000000000000000000000000000000000000" &&
              c.winner.toLowerCase() !== c.fighter2.toLowerCase();
            return (
              <ScrollReveal key={c.challengeId} animation="scale-in" delay={i * 120}>
                <Link
                  href={`/arena/${c.challengeId}`}
                  className={`flex flex-col panel-retro p-4 border-4 border-black card-hover-lift transition-all duration-200 ${badge.glow} h-full min-h-[220px]`}
                >
                  {/* Header — uniform across all cards */}
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[8px] font-black text-[var(--text-muted)] uppercase">
                      BATTLE #{c.challengeId}
                    </span>
                    <span className={`chip-status text-white ${badge.color}`}>
                      {badge.label}
                    </span>
                  </div>

                  {/* VS Display — fixed sprite size, equal vertical space */}
                  <div className="flex items-center justify-between gap-2 mb-3 flex-grow">
                    <div className="flex flex-col items-center gap-1 flex-1 min-w-0">
                      <div className={`relative ${cock1Burned ? "opacity-50 grayscale" : ""}`}>
                        <CockImage tokenId={c.cock1Id} compact alt={`Cock #${c.cock1Id}`} />
                        {cock1Burned && (
                          <span className="absolute inset-0 flex items-center justify-center">
                            <span className="bg-black/80 border border-[var(--accent-red)] px-1 py-0.5 text-[6px] font-black uppercase text-[var(--accent-red)] tracking-wider">
                              BURNED
                            </span>
                          </span>
                        )}
                      </div>
                      <CockNameLabel
                        tokenId={c.cock1Id}
                        className={`text-[8px] font-black truncate w-full text-center ${cock1Burned ? "text-[var(--text-muted)] line-through" : "text-[var(--accent-red)]"}`}
                      />
                    </div>
                    <span className="text-sm font-black text-[var(--text-muted)] italic shrink-0">VS</span>
                    <div className="flex flex-col items-center gap-1 flex-1 min-w-0">
                      {!isOpen ? (
                        <>
                          <div className={`relative ${cock2Burned ? "opacity-50 grayscale" : ""}`}>
                            <CockImage tokenId={c.cock2Id} compact alt={`Cock #${c.cock2Id}`} />
                            {cock2Burned && (
                              <span className="absolute inset-0 flex items-center justify-center">
                                <span className="bg-black/80 border border-[var(--accent-red)] px-1 py-0.5 text-[6px] font-black uppercase text-[var(--accent-red)] tracking-wider">
                                  BURNED
                                </span>
                              </span>
                            )}
                          </div>
                          <CockNameLabel
                            tokenId={c.cock2Id}
                            className={`text-[8px] font-black truncate w-full text-center ${cock2Burned ? "text-[var(--text-muted)] line-through" : "text-[var(--accent-blue)]"}`}
                          />
                        </>
                      ) : (
                        <>
                          <div className="aspect-square w-16 h-16 sm:w-20 sm:h-20 border-2 border-dashed border-[var(--text-muted)] flex items-center justify-center flex-shrink-0">
                            <span className="text-[8px] text-[var(--text-muted)]">?</span>
                          </div>
                          <span className="text-[8px] font-black text-[var(--text-muted)]">OPEN</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* CTA — fixed at bottom regardless of card height */}
                  <div className="text-center mt-auto">
                    <span className="text-[8px] font-black text-[var(--accent-gold)] uppercase tracking-wider">
                      {c.state === ChallengeState.HypePhase ? "BET NOW" : "VIEW BATTLE"} →
                    </span>
                  </div>
                </Link>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </ScrollReveal>
  );
}
