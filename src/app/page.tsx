import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import dynamic from "next/dynamic";
import { NETWORK_NAME, IS_TESTNET } from "@/config/app-config";
import { TryPlayDemo } from "@/components/TryPlayDemo";

const LandingLiveStats = dynamic(
  () => import("@/components/LandingLiveStats").then((m) => ({ default: m.LandingLiveStats })),
  { ssr: false, loading: () => <div className="h-24" /> }
);

const LandingRecentBattles = dynamic(
  () => import("@/components/LandingRecentBattles").then((m) => ({ default: m.LandingRecentBattles })),
  { ssr: false, loading: () => <div className="h-48" /> }
);

const ScrollReveal = dynamic(
  () => import("@/components/ScrollReveal").then((m) => ({ default: m.ScrollReveal })),
  { ssr: false }
);

const ShareToX = dynamic(
  () => import("@/components/ShareToX").then((m) => ({ default: m.ShareToX })),
  { ssr: false }
);

const HeroSpotlight = dynamic(
  () => import("@/components/HeroSpotlight").then((m) => ({ default: m.HeroSpotlight })),
  { ssr: false }
);

const HeroTagline = dynamic(
  () => import("@/components/HeroTagline").then((m) => ({ default: m.HeroTagline })),
  { ssr: false, loading: () => <span>TRAIN. FIGHT. BET. SURVIVE.</span> }
);

const STAR_COUNT = 48;

export default function Home() {
  return (
    <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] relative overflow-hidden">
      {/* ═══ ANIMATED BACKGROUND LAYERS ═══ */}
      <div className="hero-gradient fixed inset-0 pointer-events-none" aria-hidden />
      <div className="stars-bg" aria-hidden>
        {Array.from({ length: STAR_COUNT }).map((_, i) => (
          <div
            key={i}
            className="star"
            style={{
              left: `${(i * 7 + 3) % 98}%`,
              top: `${(i * 11 + 5) % 95}%`,
              animationDelay: `${(i % 5) * 0.4}s`,
            }}
          />
        ))}
      </div>
      <div className="scroll-grid-bg" aria-hidden />
      <div className="horizon-mountains" aria-hidden />
      <div className="horizon-glow" aria-hidden />
      <div className="pixel-rain" aria-hidden />
      <div className="scanlines scanlines-animate" />
      <div className="scanline-overlay fixed inset-0 pointer-events-none z-[15]" aria-hidden />
      <div className="crt-vignette" aria-hidden />

      <Navbar />

      <main className="relative z-10">
        {/* ═══════════════════════════════════════════════════════
            SECTION 1: HERO - Full viewport, big impact
            ═══════════════════════════════════════════════════════ */}
        <section className="min-h-screen flex flex-col items-center justify-between px-4 sm:px-6 relative pt-20 sm:pt-24 pb-8">
          {/* ═══ Full-bleed arena background ═══ */}
          <div className="hero-bg" aria-hidden>
            <img src="/feature-image.png" alt="" className="hero-bg-img" />
            <div className="hero-bg-overlay" />
          </div>

          {/* Floating orbs - ambient color bleed */}
          <div className="hero-orb hero-orb--red" aria-hidden />
          <div className="hero-orb hero-orb--gold" aria-hidden />
          <div className="hero-orb hero-orb--blue" aria-hidden />

          {/* Interactive spotlight - follows mouse / touch */}
          <HeroSpotlight />

          {/* ═══ TOP ZONE: Logo + branding ═══ */}
          <div className="relative z-10 flex flex-col items-center">
            {/* Floating token icon - bigger, more presence */}
            <div className="mb-6 sm:mb-8">
              <img
                src="/token-icon.png"
                alt="CryptoCocks"
                className="w-28 h-28 sm:w-36 sm:h-36 md:w-44 md:h-44 rounded-full border-4 border-[var(--accent-gold)] shadow-[0_0_40px_rgba(255,204,0,0.4),0_0_80px_rgba(255,204,0,0.15)] hero-float"
              />
            </div>

            {/* Decorative divider - separates logo from title */}
            <div className="flex items-center gap-3 mb-2 sm:mb-3">
              <div className="w-8 sm:w-12 h-[2px] bg-gradient-to-r from-transparent to-[var(--accent-red)]" />
              <span className="text-[7px] sm:text-[8px] font-black uppercase tracking-[0.4em] text-[var(--accent-red)]/70">CRYPTOCOCKS</span>
              <div className="w-8 sm:w-12 h-[2px] bg-gradient-to-l from-transparent to-[var(--accent-red)]" />
            </div>
          </div>

          {/* ═══ MIDDLE ZONE: Title + tagline + CTAs ═══ */}
          <div className="relative z-10 text-center flex-1 flex flex-col items-center justify-center -mt-4">
            {/* Rotating tagline - the big headline */}
            <h1 className="header-arcade italic text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl text-[var(--accent-gold)] glitch-text mb-5 sm:mb-6 min-h-[1.2em]">
              <HeroTagline />
            </h1>

            {/* Descriptor - what this actually is. Let it flow naturally; no
                forced line breaks (was awkward on mobile). */}
            <p className="text-[var(--text-secondary)] text-[9px] sm:text-[10px] md:text-xs max-w-md mx-auto uppercase tracking-[0.2em] leading-relaxed mb-8 sm:mb-10 px-4">
              Hatch a cock. Train it daily. Send it to the arena. Winner takes the loser&apos;s MNT. Loser burns on chain.
            </p>

            {/* CTA Buttons - wider gap, more presence */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-5">
              <Link
                href="/mint"
                className="btn-retro btn-retro-gold btn-glow min-h-[52px] px-8 sm:px-10 py-3.5 text-[11px] sm:text-[13px] tracking-wider"
              >
                HATCH A COCK
              </Link>
              <Link
                href="/arena"
                className="btn-retro min-h-[52px] px-8 sm:px-10 py-3.5 text-[11px] sm:text-[13px] tracking-wider"
                style={{ backgroundColor: "var(--accent-blue)" }}
              >
                WATCH & BET
              </Link>
            </div>
          </div>

          {/* ═══ BOTTOM ZONE: Scroll indicator ═══ */}
          <div className="relative z-10 animate-bounce mt-4">
            <div className="w-5 h-5 border-b-2 border-r-2 border-[var(--accent-gold)]/40 rotate-45" />
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════
            SECTION 2: LIVE STATS STRIP
            ═══════════════════════════════════════════════════════ */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
          <LandingLiveStats />
        </section>

        {/* ═══════════════════════════════════════════════════════
            SECTION: TRY A BATTLE (DEMO)
            ═══════════════════════════════════════════════════════ */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
          <TryPlayDemo />
        </section>

        {/* Separator */}
        <div className="separator-arcade max-w-3xl mx-auto" />

        {/* ═══════════════════════════════════════════════════════
            SECTION 3: QUICK START CTAs
            ═══════════════════════════════════════════════════════ */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
          <div className="max-w-3xl mx-auto space-y-5">
            <ScrollReveal animation="fade-up">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Link
                  href="/mint"
                  prefetch={false}
                  className="panel-retro group hover:-translate-y-1 active:translate-y-0 transition-all duration-200 p-5 flex flex-col gap-2 border-4 border-[var(--accent-red)] battle-glow-live"
                >
                  <p className="text-[11px] sm:text-[12px] font-black uppercase text-[var(--accent-red)]">HATCH</p>
                  <p className="text-[8px] uppercase text-[var(--text-secondary)]">Mint a fresh cock</p>
                  <p className="text-[7px] uppercase text-[var(--text-muted)] mt-auto">Min 5 MNT life bond</p>
                  <span className="btn-retro min-h-[36px] px-3 py-1.5 text-[9px] mt-2 text-center" style={{ backgroundColor: "var(--accent-red)" }}>MINT ONE</span>
                </Link>
                <Link
                  href="/club"
                  prefetch={false}
                  className="panel-retro group hover:-translate-y-1 active:translate-y-0 transition-all duration-200 p-5 flex flex-col gap-2 border-4 border-[var(--accent-gold)]"
                >
                  <p className="text-[11px] sm:text-[12px] font-black uppercase text-[var(--accent-gold)]">RAISE</p>
                  <p className="text-[8px] uppercase text-[var(--text-secondary)]">Train, feed, talk</p>
                  <p className="text-[7px] uppercase text-[var(--text-muted)] mt-auto">Daily care builds streak</p>
                  <span className="btn-retro btn-retro-gold min-h-[36px] px-3 py-1.5 text-[9px] mt-2 text-center">ENTER CLUB</span>
                </Link>
                <Link
                  href="/arena"
                  prefetch={false}
                  className="panel-retro group hover:-translate-y-1 active:translate-y-0 transition-all duration-200 p-5 flex flex-col gap-2 border-4 border-[var(--accent-blue)] battle-glow-open"
                >
                  <p className="text-[11px] sm:text-[12px] font-black uppercase text-[var(--accent-blue)]">FIGHT &amp; BET</p>
                  <p className="text-[8px] uppercase text-[var(--text-secondary)]">Live battles, open pools</p>
                  <p className="text-[7px] uppercase text-[var(--text-muted)] mt-auto">Loser burns on chain</p>
                  <span className="btn-retro min-h-[36px] px-3 py-1.5 text-[9px] mt-2 text-center" style={{ backgroundColor: "var(--accent-blue)" }}>ENTER ARENA</span>
                </Link>
              </div>
            </ScrollReveal>

            {/* ═══ THREE PERSONA FLOWS ═══ */}
            <div className="space-y-3">
              <ScrollReveal animation="fade-left" delay={50}>
                <div className="panel-bevel p-4 sm:p-5">
                  <p className="text-[9px] font-black uppercase tracking-[0.3em] text-[var(--accent-gold)] mb-3">I WANT TO RAISE A COCK</p>
                  <div className="grid grid-cols-3 gap-2 text-[8px] uppercase text-[var(--text-secondary)]">
                    <div className="panel-inset p-2.5 text-center">
                      <span className="chip-status bg-[var(--accent-gold)] text-black mb-1.5 inline-block">1</span>
                      <p className="font-black text-white mb-0.5">HATCH</p>
                      <p className="text-[var(--text-muted)]">Mint &amp; bond MNT</p>
                    </div>
                    <div className="panel-inset p-2.5 text-center">
                      <span className="chip-status bg-[var(--accent-gold)] text-black mb-1.5 inline-block">2</span>
                      <p className="font-black text-white mb-0.5">CARE</p>
                      <p className="text-[var(--text-muted)]">Feed · groom · train</p>
                    </div>
                    <div className="panel-inset p-2.5 text-center">
                      <span className="chip-status bg-[var(--accent-gold)] text-black mb-1.5 inline-block">3</span>
                      <p className="font-black text-white mb-0.5">TALK</p>
                      <p className="text-[var(--text-muted)]">Chat in-character</p>
                    </div>
                  </div>
                </div>
              </ScrollReveal>

              <ScrollReveal animation="fade-left" delay={100}>
                <div className="panel-bevel p-4 sm:p-5">
                  <p className="text-[9px] font-black uppercase tracking-[0.3em] text-[var(--accent-red)] mb-3">I WANT TO FIGHT</p>
                  <div className="grid grid-cols-3 gap-2 text-[8px] uppercase text-[var(--text-secondary)]">
                    <div className="panel-inset p-2.5 text-center">
                      <span className="chip-status bg-[var(--accent-red)] text-white mb-1.5 inline-block">1</span>
                      <p className="font-black text-white mb-0.5">SEND</p>
                      <p className="text-[var(--text-muted)]">Cock to the arena</p>
                    </div>
                    <div className="panel-inset p-2.5 text-center">
                      <span className="chip-status bg-[var(--accent-red)] text-white mb-1.5 inline-block">2</span>
                      <p className="font-black text-white mb-0.5">BATTLE</p>
                      <p className="text-[var(--text-muted)]">Pick secret moves</p>
                    </div>
                    <div className="panel-inset p-2.5 text-center">
                      <span className="chip-status bg-[var(--accent-red)] text-white mb-1.5 inline-block">3</span>
                      <p className="font-black text-white mb-0.5">WIN OR BURN</p>
                      <p className="text-[var(--text-muted)]">Take MNT or lose all</p>
                    </div>
                  </div>
                </div>
              </ScrollReveal>

              <ScrollReveal animation="fade-right" delay={150}>
                <div className="panel-bevel p-4 sm:p-5">
                  <p className="text-[9px] font-black uppercase tracking-[0.3em] text-[var(--accent-blue)] mb-3">I WANT TO BET</p>
                  <div className="grid grid-cols-3 gap-2 text-[8px] uppercase text-[var(--text-secondary)]">
                    <div className="panel-inset p-2.5 text-center">
                      <span className="chip-status bg-[var(--accent-blue)] text-white mb-1.5 inline-block">1</span>
                      <p className="font-black text-white mb-0.5">PICK A FIGHT</p>
                      <p className="text-[var(--text-muted)]">Browse open battles</p>
                    </div>
                    <div className="panel-inset p-2.5 text-center">
                      <span className="chip-status bg-[var(--accent-blue)] text-white mb-1.5 inline-block">2</span>
                      <p className="font-black text-white mb-0.5">BET</p>
                      <p className="text-[var(--text-muted)]">Back a cock with MNT</p>
                    </div>
                    <div className="panel-inset p-2.5 text-center">
                      <span className="chip-status bg-[var(--accent-blue)] text-white mb-1.5 inline-block">3</span>
                      <p className="font-black text-white mb-0.5">COLLECT</p>
                      <p className="text-[var(--text-muted)]">Claim your winnings</p>
                    </div>
                  </div>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════
            SECTION 4: RECENT BATTLES
            ═══════════════════════════════════════════════════════ */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
          <LandingRecentBattles />
        </section>

        {/* Separator */}
        <div className="separator-arcade max-w-3xl mx-auto" />

        {/* ═══════════════════════════════════════════════════════
            SECTION 5: COMMUNITY / JOIN THE ARENA
            ═══════════════════════════════════════════════════════ */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
          <ScrollReveal animation="scale-in">
            <div className="text-center panel-bevel p-8 sm:p-12 community-cta border-4 border-[var(--accent-gold)] relative overflow-hidden section-dots">
              <p className="text-[8px] text-[var(--text-muted)] uppercase tracking-[0.35em] mb-2">Ready?</p>
              <h2 className="header-arcade italic text-xl sm:text-2xl md:text-3xl text-[var(--accent-gold)] text-glow-gold mb-3">
                JOIN THE CLUB
              </h2>
              <p className="text-[9px] sm:text-[10px] uppercase text-[var(--text-secondary)] tracking-[0.2em] leading-relaxed mb-6 max-w-md mx-auto">
                Hatch a cock. Raise it strong. Send it to fight when ready. Winner takes everything. Loser burns on chain.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 mb-6">
                <Link
                  href="/mint"
                  className="btn-retro btn-retro-gold btn-glow min-h-[48px] px-8 py-3 text-[11px] tracking-wider"
                >
                  HATCH A COCK
                </Link>
                <Link
                  href="/arena"
                  className="btn-retro min-h-[48px] px-8 py-3 text-[11px] tracking-wider"
                  style={{ backgroundColor: "var(--accent-blue)" }}
                >
                  ENTER THE ARENA
                </Link>
              </div>

              <div className="flex items-center justify-center gap-4">
                <ShareToX>
                  <span className="text-[8px] sm:text-[10px] text-[var(--text-muted)] uppercase tracking-widest hover:text-[var(--accent-gold)] transition-colors cursor-pointer">
                    SHARE TO X
                  </span>
                </ShareToX>
              </div>
            </div>
          </ScrollReveal>
        </section>

        {/* ═══════════════════════════════════════════════════════
            SECTION 6: HUD STRIP + FOOTER
            ═══════════════════════════════════════════════════════ */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-8">
          <ScrollReveal animation="fade-in">
            <div className="hud-strip mb-6">
              <span>HATCH</span>
              <span className="text-[var(--accent-gold)]">·</span>
              <span>TRAIN</span>
              <span className="text-[var(--accent-gold)]">·</span>
              <span>FIGHT</span>
              <span className="text-[var(--accent-gold)]">·</span>
              <span>PERMA-DEATH</span>
              <span className="text-[var(--accent-gold)]">·</span>
              <span>{IS_TESTNET ? `${NETWORK_NAME} TESTNET` : NETWORK_NAME}</span>
            </div>

            <footer className="text-center space-y-3 pb-6">
              <div className="flex flex-wrap items-center justify-center gap-3 text-[7px] text-[var(--text-muted)] uppercase tracking-widest">
                <span className="flex items-center gap-1">
                  <span className="inline-block w-2 h-2 bg-green-500 border border-black" />
                  {NETWORK_NAME}
                </span>
                <span>·</span>
                <span>ON-CHAIN PET</span>
                <span>·</span>
                <span>LOCKED MNT STAKES</span>
                <span>·</span>
                <span>COMMIT-REVEAL COMBAT</span>
                <span>·</span>
                <Link href="/whitepaper" className="text-[var(--accent-gold)] hover:underline">WHITEPAPER</Link>
              </div>
              <p className="text-[6px] text-[var(--text-muted)] uppercase tracking-wider opacity-50">
                CRYPTOCOCKS 2026. ALL BETS ARE FINAL. LOSERS BURN FOREVER. PLAY RESPONSIBLY.
              </p>
            </footer>
          </ScrollReveal>
        </section>
      </main>
    </div>
  );
}
