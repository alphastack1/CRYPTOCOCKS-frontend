"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAccount, useConnect, useDisconnect } from "wagmi";
import { injected } from "wagmi/connectors";
import { useState, useEffect, useCallback } from "react";

const LOG = (msg: string, data?: Record<string, unknown>) => {
  if (typeof window === "undefined") return;
  console.log(`[CRYPTOCOCKS] ${msg}`, data ?? "");
};

const navLinks = [
  { href: "/", label: "HOME" },
  { href: "/mint", label: "HATCH" },
  { href: "/club", label: "CLUB" },
  { href: "/arena", label: "ARENA" },
  { href: "/leaderboard", label: "RANKS" },
] as const;

/** Detect if we're in a wallet's built-in browser (MetaMask, Trust, etc.) */
function isInWalletBrowser(): boolean {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent.toLowerCase();
  return !!(
    (window as unknown as { ethereum?: unknown }).ethereum ||
    ua.includes("metamask") ||
    ua.includes("trust") ||
    ua.includes("coinbase") ||
    ua.includes("rainbow")
  );
}

/** Detect if user is on a mobile device */
function isMobile(): boolean {
  if (typeof window === "undefined") return false;
  return /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent);
}

export function Navbar() {
  const [mounted, setMounted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showWalletHelp, setShowWalletHelp] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => setMounted(true), []);

  // Frosted glass navbar on scroll
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const pathname = usePathname();
  const { address, isConnected } = useAccount();
  const { connect } = useConnect();
  const { disconnect } = useDisconnect();

  const handleConnect = useCallback(() => {
    LOG("Wallet connect requested");
    // On mobile without an injected provider, guide user to use wallet app browser
    if (mounted && isMobile() && !isInWalletBrowser()) {
      LOG("Mobile browser without wallet detected, showing help");
      setShowWalletHelp(true);
      return;
    }
    connect({ connector: injected() });
  }, [mounted, connect]);

  const handleDisconnect = () => {
    LOG("Wallet disconnect", { address: address ? `${address.slice(0, 6)}…${address.slice(-4)}` : "" });
    disconnect();
  };

  // Close menu on route change
  useEffect(() => {
    setMenuOpen(false);
    setShowWalletHelp(false);
  }, [pathname]);

  return (
    <nav className="relative z-20">
      {/* ═══ Top bar - frosted glass on scroll ═══ */}
      <div className={`flex items-center justify-between gap-2 p-2 sm:p-3 md:p-4 border-b-2 border-[var(--accent-gold)] transition-all duration-300 ${
        scrolled
          ? "bg-[rgba(10,10,10,0.92)] backdrop-blur-[20px]"
          : "bg-transparent"
      }`}>
        {/* Logo - token icon + text */}
        <Link
          href="/"
          className="flex items-center gap-1.5 sm:gap-2 hover:scale-105 transition-transform duration-75 shrink-0"
        >
          <img
            src="/token-icon.png"
            alt=""
            className="w-8 h-8 sm:w-10 sm:h-10 md:w-11 md:h-11 rounded-full border-2 border-[var(--accent-gold)] shadow-[0_0_12px_rgba(255,204,0,0.5)]"
          />
          <span
            className="text-[12px] sm:text-[15px] md:text-lg font-black text-[var(--accent-gold)] italic tracking-wider glitch-text"
            style={{ fontFamily: "'Press Start 2P', monospace", textShadow: "0 0 12px rgba(255, 204, 0, 0.6), 0 1px 0 #000, 0 -1px 0 #000, 1px 0 0 #000, -1px 0 0 #000" }}
          >
            CRYPTOCOCKS
          </span>
        </Link>

        {/* Desktop nav links */}
        <div className="hidden md:flex items-center gap-6">
          {navLinks.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              prefetch={href === "/" ? undefined : false}
              className={`text-[10px] font-black tracking-widest transition-all hover:scale-110 whitespace-nowrap ${
                mounted && pathname === href ? "text-[var(--accent-gold)]" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {mounted && pathname === href && <span className="mr-0.5">▶</span>}
              {label}
            </Link>
          ))}
        </div>

        {/* Right side: wallet + hamburger */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Wallet */}
          {mounted && isConnected ? (
            <div className="flex items-stretch h-9 sm:h-10 border-2 border-[var(--accent-gold)]/60 bg-[var(--bg-dark)]/80 backdrop-blur-sm">
              <div className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse shrink-0" />
                <span className="font-mono text-[8px] sm:text-[10px] text-[var(--accent-gold)] font-black tracking-wide">
                  {address?.slice(0, 6)}…{address?.slice(-4)}
                </span>
              </div>
              <button
                type="button"
                onClick={handleDisconnect}
                className="flex items-center justify-center w-7 sm:w-8 border-l-2 border-[var(--accent-gold)]/40 text-[var(--text-muted)] hover:text-[var(--accent-red)] hover:bg-black/40 transition-colors text-[10px] sm:text-[11px] font-black"
                title="Disconnect"
                aria-label="Disconnect wallet"
              >
                ×
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleConnect}
              className="btn-retro btn-retro-gold h-9 sm:h-10 px-3 sm:px-5 text-[7px] sm:text-[10px] animate-pulse flex items-center"
              style={{ minHeight: 0 }}
            >
              INSERT COIN
            </button>
          )}

          {/* Mobile hamburger - matches wallet pill height (h-9 mobile, h-10 desktop) */}
          <button
            type="button"
            onClick={() => { setMenuOpen((v) => !v); setShowWalletHelp(false); }}
            className="md:hidden flex flex-col items-center justify-center gap-[3px] sm:gap-[4px] w-9 sm:w-10 h-9 sm:h-10 border-2 border-[var(--text-muted)] bg-[var(--bg-panel)] hover:border-[var(--accent-gold)] transition-colors"
            aria-label="Menu"
          >
            <span className={`block w-4 h-[2px] bg-[var(--accent-gold)] transition-transform duration-200 ${menuOpen ? "translate-y-[5px] rotate-45" : ""}`} />
            <span className={`block w-4 h-[2px] bg-[var(--accent-gold)] transition-opacity duration-200 ${menuOpen ? "opacity-0" : ""}`} />
            <span className={`block w-4 h-[2px] bg-[var(--accent-gold)] transition-transform duration-200 ${menuOpen ? "-translate-y-[5px] -rotate-45" : ""}`} />
          </button>
        </div>
      </div>

      {/* ═══ Mobile dropdown menu ═══ */}
      {menuOpen && (
        <div className="md:hidden bg-[#0a0a0a] border-b-4 border-[var(--accent-gold)] border-x-4">
          {navLinks.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              prefetch={href === "/" ? undefined : false}
              onClick={() => setMenuOpen(false)}
              className={`flex items-center px-4 py-3 text-[10px] font-black tracking-widest border-b border-[#222] transition-colors min-h-[44px] ${
                mounted && pathname === href
                  ? "text-[var(--accent-gold)] bg-[var(--bg-panel)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-panel)]"
              }`}
            >
              {mounted && pathname === href && <span className="mr-2">▶</span>}
              {label}
            </Link>
          ))}
        </div>
      )}

      {/* ═══ Mobile wallet help overlay ═══ */}
      {showWalletHelp && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4" onClick={() => setShowWalletHelp(false)}>
          <div className="panel-bevel p-5 max-w-sm w-full text-center" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-[11px] font-black text-[var(--accent-gold)] uppercase tracking-wider mb-4">
              CONNECT WALLET
            </h3>
            <p className="text-[8px] text-[var(--text-muted)] uppercase mb-4 leading-relaxed">
              Open this site in your wallet app&apos;s browser to connect:
            </p>
            <div className="space-y-2 mb-4">
              <a
                href={`https://metamask.app.link/dapp/${typeof window !== "undefined" ? window.location.host + window.location.pathname : "cryptococks.fun"}`}
                className="btn-retro btn-retro-gold w-full min-h-[44px] text-[10px] flex items-center justify-center gap-2"
              >
                OPEN IN METAMASK
              </a>
              <a
                href={`trust://open_url?coin_id=60&url=${typeof window !== "undefined" ? encodeURIComponent(window.location.href) : ""}`}
                className="btn-retro w-full min-h-[44px] text-[10px] flex items-center justify-center gap-2 bg-[var(--bg-panel)] text-white border-2 border-[var(--text-muted)]"
              >
                OPEN IN TRUST WALLET
              </a>
            </div>
            <p className="text-[7px] text-[var(--text-muted)] uppercase mb-3">
              Or copy this URL and paste it in any wallet browser
            </p>
            <button
              type="button"
              onClick={() => {
                if (typeof navigator !== "undefined" && navigator.clipboard) {
                  navigator.clipboard.writeText(window.location.href);
                  const btn = document.activeElement as HTMLButtonElement;
                  if (btn) { btn.textContent = "COPIED!"; setTimeout(() => { btn.textContent = "COPY LINK"; }, 1500); }
                }
              }}
              className="btn-retro w-full min-h-[44px] text-[9px] bg-[var(--bg-panel)] text-[var(--accent-blue)] border-2 border-[var(--accent-blue)]"
            >
              COPY LINK
            </button>
            <button
              type="button"
              onClick={() => setShowWalletHelp(false)}
              className="mt-3 text-[8px] text-[var(--text-muted)] uppercase hover:text-white block mx-auto"
            >
              CANCEL
            </button>
          </div>
        </div>
      )}
    </nav>
  );
}
