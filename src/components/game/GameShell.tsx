"use client";

/**
 * Root container of the game experience. ONE mounted instance, scene state
 * driven by useGameState. No Next router navigation inside the shell -
 * scene changes are pushState only, so transitions feel like a single app.
 *
 * Two responsive layout modes off ONE DOM tree:
 *
 *   Mobile (≤ 640px) - stacked column at max-width 480px:
 *     ┌────────────────┐
 *     │ [TopBar]       │
 *     │ [CockCard]     │
 *     │ ┌────────────┐ │
 *     │ │  (scene)   │ │
 *     │ └────────────┘ │
 *     │ [ActionBar]    │
 *     └────────────────┘
 *
 *   Desktop (≥ 768px) - Aavegotchi-style full-viewport with floating HUD:
 *     ┌─────────────────────────────────────────────┐
 *     │ ←  scene fills the whole viewport         → │
 *     │ ┌──────────────┐                            │
 *     │ │  CockCard    │                            │
 *     │ └──────────────┘  ← floats top-left          │
 *     │                                              │
 *     │           BIG cock sprite                    │
 *     │                                              │
 *     │              ┌──────────────────┐            │
 *     │              │ care · nav · ... │ ← bottom-  │
 *     │              └──────────────────┘   center   │
 *     │ [TopBar - slim absolute strip on top]        │
 *     └─────────────────────────────────────────────┘
 */
import { useEffect, useState } from "react";
import { useAccount, useConnect, useDisconnect } from "wagmi";
import { useQueryClient } from "@tanstack/react-query";
import { useGameState, GameStateProvider, type SceneId } from "@/hooks/useGameState";
import { useActiveCock } from "@/hooks/useActiveCock";
import { CockCard } from "./CockCard";
import { ActionBar, type NavButton, type CareChip } from "./ActionBar";
import { SceneCoop } from "./scenes/SceneCoop";
import { SceneFeed } from "./scenes/SceneFeed";
import { SceneGroom } from "./scenes/SceneGroom";
import { SceneTrain } from "./scenes/SceneTrain";
import { SceneMint } from "./scenes/SceneMint";
import { SceneVault } from "./scenes/SceneVault";
import { SceneRanks } from "./scenes/SceneRanks";
import { SceneArena } from "./scenes/SceneArena";
import { SceneBattle } from "./scenes/SceneBattle";
import { SceneCock } from "./scenes/SceneCock";
import { MenuDrawer } from "./MenuDrawer";

const MUTE_LS_KEY = "cryptococks:audioMuted";
// NOTE: WrongChainBanner is rendered globally in src/app/layout.tsx, so we
// intentionally do NOT mount it inside the shell - that caused a duplicate.

interface GameShellProps {
  /** Optional initial scene override (used by old-route redirects). */
  initialScene?: SceneId;
  initialParams?: Record<string, string>;
}

/** Human-readable scene labels for the TopBar title. */
const SCENE_TITLE: Record<SceneId, string> = {
  coop:   "the coop",
  feed:   "feeding time",
  groom:  "grooming",
  train:  "training",
  arena:  "arena",
  battle: "battle",
  mint:   "hatchery",
  vault:  "vault",
  ranks:  "ranks",
  cock:   "fighter card",
};

/** Outer GameShell — mounts the GameStateProvider so every scene shares
 *  the same scene state. The actual layout lives in GameShellInner. */
export function GameShell(props: GameShellProps) {
  return (
    <GameStateProvider
      initial={props.initialScene ? { scene: props.initialScene, params: props.initialParams ?? {} } : undefined}
    >
      <GameShellInner {...props} />
    </GameStateProvider>
  );
}

function GameShellInner({ initialScene, initialParams }: GameShellProps) {
  const { state, go, replace } = useGameState();
  const { cock, status: cockStatus } = useActiveCock();
  const { address, isConnected, chainId: walletChainId, status: accountStatus } = useAccount();
  const { connectors, connect, isPending: isConnecting } = useConnect();
  const { disconnect } = useDisconnect();
  const queryClient = useQueryClient();

  // Hydration-safe wallet display: the SSR render has no wallet context, so
  // we render the same "INSERT COIN" label until the client has mounted.
  // Without this guard React throws a hydration mismatch when the user is
  // already connected and the server-rendered button text doesn't match.
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  // Boot splash: a full-screen overlay that covers the shell until the app
  // has truly settled, so the user never sees the jarring flash of the
  // "INSERT COIN / disconnected" state before wagmi finishes its silent
  // auto-reconnect. We lift the splash once:
  //   (a) a minimum beat has passed (280ms — avoids a 1-frame flicker), AND
  //   (b) wagmi is no longer mid-(re)connect — i.e. status is "connected"
  //       or "disconnected", not "reconnecting"/"connecting"
  //   ... OR a hard cap of 2500ms elapses so a hung wallet never traps us
  //       behind the splash forever.
  const [minBeatDone, setMinBeatDone] = useState(false);
  const [hardCapDone, setHardCapDone] = useState(false);
  useEffect(() => {
    const t1 = setTimeout(() => setMinBeatDone(true), 280);
    const t2 = setTimeout(() => setHardCapDone(true), 2500);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, []);
  const walletSettled = accountStatus === "connected" || accountStatus === "disconnected";
  const bootReady = hardCapDone || (minBeatDone && mounted && walletSettled);

  // Menu drawer is a stateful overlay (NOT a scene). It opens on top of
  // whatever scene the player is currently in, and closes back to that
  // same scene - so the user never loses their place.
  const [menuOpen, setMenuOpen] = useState(false);

  // Audio mute toggle persists across sessions.
  const [audioMuted, setAudioMuted] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    setAudioMuted(window.localStorage.getItem(MUTE_LS_KEY) === "1");
  }, []);
  const toggleMute = () => {
    setAudioMuted((m) => {
      const next = !m;
      if (typeof window !== "undefined") {
        window.localStorage.setItem(MUTE_LS_KEY, next ? "1" : "0");
      }
      return next;
    });
  };

  // Refetch on-chain reads when the wallet's chain changes (e.g. the user
  // taps "switch to Mantle" in the WrongChainBanner). Without this the
  // cock list / vitals stay frozen until the user manually reloads.
  useEffect(() => {
    if (walletChainId === undefined) return;
    queryClient.invalidateQueries();
  }, [walletChainId, queryClient]);

  const onWalletTap = () => {
    if (isConnected) {
      disconnect();
      return;
    }
    // Is there an injected EIP-1193 provider in this browser? On desktop
    // that's the Rabby/MetaMask extension; inside a wallet's in-app
    // browser (Trust, MetaMask, Rabby mobile) it's the wallet itself.
    const hasProvider =
      typeof window !== "undefined" &&
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      Boolean((window as any).ethereum);

    if (!hasProvider) {
      // Plain mobile Chrome/Safari has NO injected provider, so the connect
      // call was failing silently. Deep-link into MetaMask's in-app browser
      // pointed back at this exact page — once it reopens there, window.
      // ethereum exists and the normal injected flow works. (MetaMask's
      // universal link also offers "open in another wallet".)
      if (typeof window !== "undefined") {
        const host = window.location.host;
        const path = window.location.pathname + window.location.search;
        window.location.href = `https://metamask.app.link/dapp/${host}${path}`;
      }
      return;
    }

    const injected = connectors.find((c) => c.id === "injected");
    if (injected) { connect({ connector: injected }); return; }
    if (connectors[0]) connect({ connector: connectors[0] });
  };

  useEffect(() => {
    if (!initialScene) return;
    replace(initialScene, initialParams ?? {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialScene]);

  const careScenes: readonly SceneId[] = ["coop", "feed", "groom", "train"];
  const inCareFamily = careScenes.includes(state.scene);
  const care: CareChip[] = inCareFamily
    ? [
        { id: "feed",  label: "Feed",  sub: "+ENERGY", destination: "Kitchen", tint: "energy", onTap: () => go("feed"),  active: state.scene === "feed"  },
        { id: "groom", label: "Groom", sub: "+MOOD",   destination: "Bath",    tint: "mood",   onTap: () => go("groom"), active: state.scene === "groom" },
        { id: "train", label: "Train", sub: "+GRIT",   destination: "Gym",     tint: "grit",   onTap: () => go("train"), active: state.scene === "train" },
      ]
    : [];

  // ActionBar nav: only the major destinations a player hits often.
  // Hatchery, Pecking Order, Sound, Links all live behind the gear icon
  // in the top bar (MenuDrawer) - they're occasional, not core loop.
  const isInArenaFamily = state.scene === "arena" || state.scene === "battle";
  const isInVaultFamily = state.scene === "vault" || state.scene === "cock";
  const nav: NavButton[] = [
    { id: "coop",  label: "Coop",  onTap: () => go("coop"),  active: state.scene === "coop" || (inCareFamily && !isInArenaFamily && !isInVaultFamily) },
    { id: "arena", label: "Arena", onTap: () => go("arena"), active: isInArenaFamily, variant: "danger" },
    { id: "vault", label: "Vault", onTap: () => go("vault"), active: isInVaultFamily, variant: "primary" },
  ];

  const sceneTitle = SCENE_TITLE[state.scene] ?? state.scene;

  // TopBar - visual treatment shifts at the desktop breakpoint.
  // Mobile: solid bordered strip with 3-column layout (brand · title · wallet).
  // Desktop: floating semi-transparent strip with the brand + scene title
  //          grouped on the LEFT so they read as one unit, wallet on the right.
  const topBar = (
    <header className="gs-topbar flex items-center gap-2 sm:gap-4 lg:gap-8 px-2 py-2">
      <div className="gs-brand-cluster flex items-center gap-2 sm:gap-3 min-w-0">
        <a
          href="/"
          aria-label="Back to CryptoCocks home"
          className="gs-brand-link group flex items-center gap-2 shrink-0"
        >
          {/* Tiny circular logo dot, echoes the landing hero brand mark. */}
          <span aria-hidden className="gs-brand-dot inline-block w-3 h-3 sm:w-4 sm:h-4 rounded-full bg-[var(--accent-red)] border-2 border-[var(--accent-gold)] shadow-[0_0_8px_rgba(255,204,0,0.4)]" />
          <span className="text-[9px] sm:text-[11px] font-black italic tracking-[0.18em] sm:tracking-[0.22em] text-[var(--accent-gold)] whitespace-nowrap group-hover:text-white transition-colors">
            CRYPTOCOCKS
          </span>
        </a>
        <span aria-hidden className="gs-divider hidden md:inline-block w-px h-4 bg-[var(--accent-gold)] opacity-40 shrink-0" />
        <span className="gs-topbar-title text-[7px] sm:text-[10px] uppercase tracking-[0.3em] text-[var(--text-muted)] truncate font-black italic">
          {sceneTitle}
        </span>
      </div>
      {/* Spacer pushes the wallet chip to the right on mobile (where brand
          + title use the natural width). On desktop md:flex-1 also works. */}
      <span className="flex-1 min-w-0" aria-hidden />
      {/* Wallet button: every wallet-derived attribute (label, disabled, text)
          is gated on the `mounted` flag so SSR and the FIRST client render
          produce identical HTML. After hydration we flip to real values. */}
      <button
        type="button"
        onClick={onWalletTap}
        disabled={mounted ? isConnecting : false}
        aria-label={mounted && isConnected ? "Disconnect wallet" : "Connect wallet"}
        className="gs-wallet-chip h-7 sm:h-9 px-2 sm:px-3 inline-flex items-center text-[8px] sm:text-[10px] font-black tracking-[0.18em] text-[var(--accent-gold)] hover:text-black hover:bg-[var(--accent-gold)] font-mono border-2 border-black disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors bg-[#0a0a0a]"
      >
        {!mounted
          ? "INSERT COIN"
          : isConnecting
            ? "..."
            : isConnected && address
              ? `${address.slice(2, 6)}…${address.slice(-4)}`
              : "INSERT COIN"}
      </button>
      {/* Settings gear - opens the SettingsDrawer overlay. SAME height as the
          wallet chip (h-7/h-9) so the two buttons line up. */}
      <button
        type="button"
        onClick={() => setMenuOpen((o) => !o)}
        aria-label="Open settings"
        aria-expanded={menuOpen}
        className="gs-menu-btn shrink-0 h-7 w-7 sm:h-9 sm:w-9 inline-flex items-center justify-center border-2 border-black bg-[#0a0a0a] text-[var(--accent-gold)] hover:bg-[var(--accent-gold)] hover:text-black transition-colors"
      >
        <GearIcon />
      </button>
    </header>
  );

  const cockCard = (
    <div className="gs-cockcard-wrap">
      {/* Force "disconnected" until the client has mounted so SSR and the
          first client render produce identical HTML. wagmi can auto-
          reconnect on mount which would otherwise flip the CockCard into
          "loading" (showing "···") while SSR showed "?" - hydration error. */}
      <CockCard
        cock={mounted ? cock : null}
        status={mounted ? cockStatus : "disconnected"}
        onCardTap={() =>
          // Tapping the HUD card opens the active fighter's detail card
          // (traits / vitals / record). If there's no active cock yet,
          // fall back to the Vault so the player can pick / hatch one.
          cock ? go("cock", { id: cock.tokenId.toString() }) : go("vault")
        }
      />
    </div>
  );

  const actionBar = (
    <div className="gs-actionbar-wrap">
      <ActionBar scene={state.scene} care={care} nav={nav} />
    </div>
  );

  const sceneCanvas = (
    <main className="gs-scene flex-1 relative overflow-hidden">
      {state.scene === "coop"  && <SceneCoop  cock={cock} />}
      {state.scene === "feed"  && <SceneFeed  cock={cock} />}
      {state.scene === "groom" && <SceneGroom cock={cock} />}
      {state.scene === "train" && <SceneTrain cock={cock} />}
      {state.scene === "mint"   && <SceneMint />}
      {state.scene === "vault"  && <SceneVault />}
      {state.scene === "ranks"  && <SceneRanks />}
      {state.scene === "arena"  && <SceneArena />}
      {state.scene === "battle" && <SceneBattle />}
      {state.scene === "cock"   && <SceneCock />}
    </main>
  );

  return (
    <div className="game-shell-root">
      {topBar}
      {cockCard}
      {sceneCanvas}
      {actionBar}

      <MenuDrawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        audioMuted={audioMuted}
        onToggleMute={toggleMute}
      />

      {/* Boot splash: opaque on first paint, fades out after a beat so the
          user never sees the layout mid-hydration. Removed from DOM after
          the transition so it doesn't intercept any pointer events. */}
      <div className={`gs-boot ${bootReady ? "gs-boot--gone" : ""}`} aria-hidden={bootReady}>
        <div className="gs-boot-inner">
          <p className="text-[10px] uppercase tracking-[0.5em] text-[var(--accent-gold)] font-black animate-pulse">
            CryptoCocks
          </p>
        </div>
      </div>

      <style jsx global>{`
        /* Boot splash: covers the shell on first paint so the user never
           sees a flash of half-loaded UI. Same dark color as the shell BG
           so the transition is invisible. */
        .gs-boot {
          position: fixed;
          inset: 0;
          z-index: 9999;
          background: var(--bg-dark);
          display: flex;
          align-items: center;
          justify-content: center;
          transition: opacity 220ms ease-out;
        }
        .gs-boot--gone {
          opacity: 0;
          pointer-events: none;
        }
        .gs-boot-inner { text-align: center; }

        /* ── Mobile (≤ 640px): vertical stacked shell ──────────────── */
        .game-shell-root {
          display: flex;
          flex-direction: column;
          height: 100dvh;
          max-height: 100dvh;
          min-height: 0;
          width: 100%;
          max-width: 480px;
          margin: 0 auto;
          background: var(--bg-dark);
          border-left: 2px solid #000;
          border-right: 2px solid #000;
          position: relative;
          z-index: 2;
        }
        .gs-topbar {
          border-bottom: 3px solid #000;
          background: linear-gradient(180deg, #181818 0%, #0a0a0a 100%);
          box-shadow: inset 0 -1px 0 0 rgba(255, 204, 0, 0.15);
        }
        .gs-brand-cluster {
          padding: 2px 6px;
        }
        .gs-cockcard-wrap {
          flex-shrink: 0;
        }
        .gs-actionbar-wrap {
          flex-shrink: 0;
        }
        .gs-scene {
          flex: 1;
          min-height: 0;
          position: relative;
          z-index: 1;
        }

        /* ── Desktop (≥ 768px): full-viewport with floating HUD ───── */
        @media (min-width: 768px) {
          .game-shell-root {
            display: block;
            max-width: none;
            width: 100vw;
            height: 100dvh;
            border-left: 0;
            border-right: 0;
            margin: 0;
            background: transparent;
          }
          /* Scene fills the whole viewport behind everything */
          .gs-scene {
            position: absolute;
            inset: 0;
            z-index: 0;
            flex: none;
          }
          /* TopBar wraps the floating brand + wallet chips. The strip
             itself is transparent: each pill (brand cluster, wallet chip)
             has its own opaque backdrop so they read as discrete UI
             elements on any backdrop instead of bleeding into the scene. */
          .gs-topbar {
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            z-index: 30;
            background: transparent;
            border-bottom: 0;
            box-shadow: none;
            padding: 14px 20px;
            pointer-events: none;
          }
          .gs-brand-cluster {
            background: linear-gradient(180deg, #161616 0%, #050505 100%);
            padding: 6px 12px;
            border: 2px solid #000;
            box-shadow:
              inset 0 0 0 1px rgba(255, 204, 0, 0.25),
              3px 3px 0 0 rgba(0, 0, 0, 0.7);
            pointer-events: auto;
          }
          .gs-wallet-chip {
            pointer-events: auto;
            box-shadow: 3px 3px 0 0 #000;
          }
          .gs-menu-btn {
            pointer-events: auto;
            box-shadow: 3px 3px 0 0 #000;
          }
          /* CockCard floats top-left with the chunky bevel-style halo
             that matches the .panel-bevel cards on /club + /arena. */
          .gs-cockcard-wrap {
            position: absolute;
            top: 60px;
            left: 20px;
            z-index: 20;
            width: min(340px, 30vw);
            border: 3px solid #000;
            box-shadow:
              inset 0 0 0 2px rgba(255, 204, 0, 0.6),
              6px 6px 0 0 rgba(0, 0, 0, 0.8);
          }
          /* ActionBar docks at bottom-center with chunky bevel shadow */
          .gs-actionbar-wrap {
            position: absolute;
            bottom: 20px;
            left: 50%;
            transform: translateX(-50%);
            z-index: 20;
            width: min(720px, calc(100vw - 40px));
            box-shadow:
              inset 0 0 0 2px #3a3a3a,
              6px 6px 0 0 rgba(0, 0, 0, 0.8);
            border-radius: 0;
            overflow: hidden;
            border: 3px solid #000;
          }
        }

        /* ── Wider desktop (≥ 1280px): more breathing room ─────────── */
        @media (min-width: 1280px) {
          .gs-cockcard-wrap {
            top: 72px;
            left: 32px;
            width: 360px;
          }
          .gs-actionbar-wrap {
            bottom: 32px;
            width: min(840px, calc(100vw - 64px));
          }
          .gs-topbar {
            padding: 14px 28px;
          }
        }
      `}</style>
    </div>
  );
}

/** Pixel-art cog/gear for the settings button. A solid round-ish body with
 *  4 chunky teeth flush against it (N/S/E/W) and a clear center hole — reads
 *  as a gear even at 18px. Uses currentColor so it tints with the button's
 *  text color (gold default, black on hover). The hole + corner notches use
 *  a dark fill that matches the button background so they punch through. */
function GearIcon() {
  // Built from currentColor shapes ONLY — the center is genuinely
  // transparent (not a dark fill) so the hole reads correctly whether the
  // button bg is dark (default) or gold (hover).
  return (
    <svg width="18" height="18" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden>
      {/* 4 chunky teeth flush to the body (N / S / W / E) */}
      <rect x="6"  y="1"  width="4" height="3" fill="currentColor" />
      <rect x="6"  y="12" width="4" height="3" fill="currentColor" />
      <rect x="1"  y="6"  width="3" height="4" fill="currentColor" />
      <rect x="12" y="6"  width="3" height="4" fill="currentColor" />
      {/* Square-donut body: 4 bars frame a transparent center hole */}
      <rect x="4" y="3"  width="8" height="3" fill="currentColor" />
      <rect x="4" y="10" width="8" height="3" fill="currentColor" />
      <rect x="3" y="4"  width="3" height="8" fill="currentColor" />
      <rect x="10" y="4" width="3" height="8" fill="currentColor" />
    </svg>
  );
}
