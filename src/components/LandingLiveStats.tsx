"use client";

import { useEffect, useRef, useState } from "react";
import { useChallenges } from "@/hooks/useChallenges";
import { ScrollReveal } from "@/components/ScrollReveal";

/** Animated counter that ticks up from 0 to target value. */
function AnimatedCounter({ target, suffix = "", prefix = "" }: { target: number; suffix?: string; prefix?: string }) {
  const [value, setValue] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const hasAnimated = useRef(false);

  useEffect(() => {
    if (hasAnimated.current || target === 0) {
      setValue(target);
      return;
    }

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion) {
      setValue(target);
      hasAnimated.current = true;
      return;
    }

    hasAnimated.current = true;
    const duration = 1200;
    const startTime = performance.now();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(eased * target));
      if (progress < 1) requestAnimationFrame(animate);
    };

    requestAnimationFrame(animate);
  }, [target]);

  return (
    <span ref={ref}>
      {prefix}{value}{suffix}
    </span>
  );
}

export function LandingLiveStats() {
  const { challenges, hypePhase, pending, accepted, completed } = useChallenges();

  // Derive stats from challenge data
  const totalBattles = challenges.length;
  const activeBattles = hypePhase.length + pending.length + accepted.length;
  const completedBattles = completed.length;

  // Count unique fighters (unique cock IDs)
  const uniqueCocks = new Set<string>();
  for (const c of challenges) {
    uniqueCocks.add(String(c.cock1Id));
    if (c.cock2Id !== 0n) uniqueCocks.add(String(c.cock2Id));
  }
  const totalFighters = uniqueCocks.size;

  const stats = [
    { label: "FIGHTERS", value: totalFighters, icon: "+" },
    { label: "TOTAL BATTLES", value: totalBattles, icon: "#" },
    { label: "ACTIVE NOW", value: activeBattles, icon: "!" },
    { label: "COMPLETED", value: completedBattles, icon: "~" },
  ];

  return (
    <ScrollReveal animation="fade-up" delay={100}>
      <div className="relative overflow-hidden">
        {/* Animated background strip */}
        <div className="absolute inset-0 bg-gradient-to-r from-[var(--accent-red)]/5 via-[var(--accent-gold)]/10 to-[var(--accent-blue)]/5" />
        <div className="relative grid grid-cols-2 sm:grid-cols-4 gap-0 border-4 border-black bg-[#0a0a0a]">
          {stats.map((stat, i) => (
            <div
              key={stat.label}
              className={`p-4 sm:p-6 text-center ${i < stats.length - 1 ? "border-r border-[#222]" : ""} group hover:bg-[#111] transition-colors`}
            >
              <div className="text-[8px] text-[var(--text-muted)] uppercase tracking-[0.3em] mb-2">
                {stat.label}
              </div>
              <div className="text-xl sm:text-2xl font-black text-[var(--accent-gold)] stat-counter">
                <AnimatedCounter target={stat.value} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </ScrollReveal>
  );
}
