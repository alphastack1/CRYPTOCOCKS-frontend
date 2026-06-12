"use client";

/**
 * Settings drawer - slides over the current scene when the gear icon is
 * tapped. Houses ONLY settings + external links - NOT first-class
 * destinations. (User feedback: "mint and leaderboard shouldn't be in
 * settings menu — those are real things for a person to do. Settings is
 * for backend stuff like mute, wallet, txn history.") So:
 *
 *   - HATCHERY moved into the Vault scene (CTA tile)
 *   - PECKING ORDER moved into the Arena scene (tab)
 *
 *   Remaining here:
 *   - Audio mute toggle
 *   - Whitepaper / Home / X (external/marketing links)
 *   - Wallet info + disconnect
 *
 * The drawer is a stateful overlay, NOT a scene. Scenes stay where they
 * are when the drawer opens, and the user resumes them when it closes.
 * On mobile it's a bottom sheet; on desktop it slides in from the right.
 */
import { useEffect } from "react";
import { useAccount, useDisconnect } from "wagmi";

interface MenuDrawerProps {
  open: boolean;
  onClose: () => void;
  audioMuted: boolean;
  onToggleMute: () => void;
}

export function MenuDrawer({ open, onClose, audioMuted, onToggleMute }: MenuDrawerProps) {
  const { isConnected, address } = useAccount();
  const { disconnect } = useDisconnect();

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Lock body scroll while open
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (open) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => { document.body.style.overflow = prev; };
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex md:items-stretch md:justify-end items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Game menu"
    >
      {/* Scrim */}
      <button
        type="button"
        aria-label="Close menu"
        onClick={onClose}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm cursor-pointer"
      />

      {/* Drawer panel */}
      <div
        className="
          relative z-10 w-full max-w-md md:max-w-sm md:h-full
          bg-[var(--bg-panel)] border-t-4 md:border-t-0 md:border-l-4 border-[var(--accent-gold)]
          shadow-[0_-12px_32px_rgba(0,0,0,0.55)] md:shadow-[-8px_0_24px_rgba(0,0,0,0.55)]
          flex flex-col
        "
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b-2 border-black bg-black">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[var(--accent-gold)] italic">
            Settings
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="text-[var(--accent-gold)] hover:text-white font-black text-lg w-8 h-8 flex items-center justify-center border border-[var(--accent-gold)]"
          >
            ✕
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto">
          <Section title="Sound">
            <DrawerToggle
              label="Sound effects"
              sub={audioMuted ? "Muted" : "On"}
              value={!audioMuted}
              onToggle={onToggleMute}
            />
          </Section>

          <Section title="Links">
            <DrawerLink
              label="Whitepaper"
              sub="The full design doc"
              href="/whitepaper"
              external={false}
            />
            <DrawerLink
              label="Home"
              sub="Marketing site + intro"
              href="/"
              external={false}
            />
            <DrawerLink
              label="X / Twitter"
              sub="@alphastack1"
              href="https://x.com/alphastack1"
              external
            />
          </Section>

          {isConnected && address && (
            <Section title="Wallet">
              <DrawerItem
                label={`${address.slice(0, 6)}…${address.slice(-4)}`}
                sub="Disconnect this wallet"
                onTap={() => { disconnect(); onClose(); }}
                accent="var(--accent-red)"
                glyph="✕"
                danger
              />
            </Section>
          )}

          <div className="px-4 py-3 text-center">
            <p className="text-[7px] uppercase tracking-[0.3em] text-[var(--text-muted)]">
              cryptococks · mantle
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-black/60">
      <p className="px-4 pt-3 pb-1.5 text-[7px] font-black uppercase tracking-[0.35em] text-[var(--accent-gold)]">
        {title}
      </p>
      <div>{children}</div>
    </div>
  );
}

function DrawerItem({
  label, sub, onTap, accent, glyph, danger = false,
}: {
  label: string; sub: string; onTap: () => void;
  accent: string; glyph: string; danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onTap}
      className={`
        w-full flex items-center gap-3 px-4 py-2.5
        hover:bg-[var(--bg-light,#2a2a2a)] transition-colors text-left
        ${danger ? "border-l-2 border-[var(--accent-red)]" : ""}
      `}
    >
      <span
        aria-hidden
        className="w-6 h-6 flex items-center justify-center text-[14px] font-black border-2 border-black"
        style={{ background: accent, color: "#000" }}
      >
        {glyph}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[10px] font-black uppercase tracking-wider text-[var(--text-primary)]">
          {label}
        </span>
        <span className="block text-[8px] uppercase text-[var(--text-muted)] tracking-widest mt-0.5">
          {sub}
        </span>
      </span>
    </button>
  );
}

function DrawerLink({
  label, sub, href, external,
}: { label: string; sub: string; href: string; external: boolean }) {
  return (
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--bg-light,#2a2a2a)] transition-colors"
    >
      <span
        aria-hidden
        className="w-6 h-6 flex items-center justify-center text-[14px] font-black border-2 border-black bg-[var(--bg-light,#333)] text-[var(--accent-gold)]"
      >
        {external ? "↗" : ">"}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[10px] font-black uppercase tracking-wider text-[var(--text-primary)]">
          {label}
        </span>
        <span className="block text-[8px] uppercase text-[var(--text-muted)] tracking-widest mt-0.5">
          {sub}
        </span>
      </span>
    </a>
  );
}

function DrawerToggle({
  label, sub, value, onToggle,
}: { label: string; sub: string; value: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      role="switch"
      aria-checked={value}
      className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--bg-light,#2a2a2a)] transition-colors text-left"
    >
      <span
        aria-hidden
        className="w-6 h-6 flex items-center justify-center text-[12px] font-black border-2 border-black bg-[var(--bg-light,#333)] text-[var(--accent-gold)]"
      >
        {value ? "♪" : "○"}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[10px] font-black uppercase tracking-wider text-[var(--text-primary)]">
          {label}
        </span>
        <span className="block text-[8px] uppercase text-[var(--text-muted)] tracking-widest mt-0.5">
          {sub}
        </span>
      </span>
      <span
        className={`shrink-0 h-5 w-9 border-2 border-black flex items-center px-0.5 transition-colors ${value ? "bg-[var(--accent-gold)] justify-end" : "bg-[var(--bg-dark)] justify-start"}`}
      >
        <span className="w-3 h-3 bg-black" />
      </span>
    </button>
  );
}
