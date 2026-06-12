"use client";

/**
 * Owns the GameShell's scene state. The single mental model:
 *
 *   sceneState = { scene: SceneId, params?: Record<string, string> }
 *
 * The shell mounts once at /play. When the user taps an action button the
 * scene state changes IN PLACE - no Next router push, no remount, no flash.
 * The URL is updated via history.pushState() so that shares + back/forward
 * still work. Visiting /play?scene=cock&id=12 deep-links into the scene.
 *
 * CRITICAL: state is shared via GameStateContext. Calling useGameState()
 * from a child scene returns the SAME state instance the shell holds, so
 * when a scene calls `go("battle")` the shell sees the change and rotates
 * to SceneBattle. Without the context each component got its own useState
 * and `go()` would update the URL but not the parent's rendered scene.
 *
 * The old routes (/cock/[id], /arena/[id], etc) become tiny redirect pages
 * that push the user into /play with the right params on mount.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

export type SceneId =
  | "coop"     // default home, active cock idling
  | "feed"     // kitchen + RPS modal
  | "groom"    // bath + RPS
  | "train"    // gym + RPS
  | "arena"    // battle list
  | "battle"   // single battle detail; params.id required
  | "mint"     // hatchery
  | "vault"    // all-cocks carousel
  | "ranks"    // leaderboard
  | "cock";    // single cock detail; params.id required (legacy /cock/[id] target)

const VALID_SCENES: readonly SceneId[] = [
  "coop", "feed", "groom", "train", "arena", "battle",
  "mint", "vault", "ranks", "cock",
];

export interface SceneState {
  scene: SceneId;
  params: Record<string, string>;
}

const DEFAULT: SceneState = { scene: "coop", params: {} };

function parseUrl(search: string): SceneState {
  const sp = new URLSearchParams(search);
  const raw = sp.get("scene");
  // Whitelist - unknown scenes fall back to coop instead of rendering the
  // "wired up next phase" stub for arbitrary user input.
  const scene: SceneId = (raw && (VALID_SCENES as readonly string[]).includes(raw))
    ? (raw as SceneId)
    : "coop";
  const params: Record<string, string> = {};
  sp.forEach((v, k) => { if (k !== "scene") params[k] = v; });
  return { scene, params };
}

function toUrl(state: SceneState): string {
  const sp = new URLSearchParams();
  if (state.scene !== "coop") sp.set("scene", state.scene);
  for (const [k, v] of Object.entries(state.params)) sp.set(k, v);
  const qs = sp.toString();
  return qs ? `/play?${qs}` : "/play";
}

function sameState(a: SceneState, b: SceneState): boolean {
  if (a.scene !== b.scene) return false;
  const ak = Object.keys(a.params);
  const bk = Object.keys(b.params);
  if (ak.length !== bk.length) return false;
  for (const k of ak) if (a.params[k] !== b.params[k]) return false;
  return true;
}

interface UseGameStateOpts {
  initial?: SceneState;
}

/** The value the GameStateContext provides. Same shape useGameState returns. */
export interface GameStateValue {
  state: SceneState;
  go: (scene: SceneId, params?: Record<string, string>) => void;
  replace: (scene: SceneId, params?: Record<string, string>) => void;
}

const GameStateContext = createContext<GameStateValue | null>(null);

/**
 * The root provider. Mount ONCE near the top of the shell, then every
 * useGameState() call inside reads the same shared state.
 */
export function GameStateProvider({ children, initial }: { children: React.ReactNode; initial?: SceneState }) {
  const value = useGameStateInternal({ initial });
  return <GameStateContext.Provider value={value}>{children}</GameStateContext.Provider>;
}

/**
 * Use the shared scene state. If a Provider is present (normal case inside
 * the GameShell) we read from context. If not (e.g. a unit test mounting a
 * scene in isolation) we fall back to a private useState - safe but isolated.
 */
export function useGameState(_opts: UseGameStateOpts = {}): GameStateValue {
  const ctx = useContext(GameStateContext);
  if (ctx) return ctx;
  // Standalone fallback (no provider): each call gets its own state. This
  // path should only fire in tests/storybook - inside GameShell every scene
  // sits below GameStateProvider and reads the shared instance.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return useGameStateInternal(_opts);
}

function useGameStateInternal(opts: UseGameStateOpts = {}): GameStateValue {
  // SSR-safe initial: prefer caller's `initial`, else default to coop. We
  // re-parse window.location.search on mount so deep-linked URLs settle.
  const [state, setState] = useState<SceneState>(opts.initial ?? DEFAULT);
  const stateRef = useRef(state);
  stateRef.current = state;

  // On mount: parse current URL once. We don't want to overwrite on every
  // re-render so the effect runs only on mount. If the URL had an invalid
  // scene (e.g. /play?scene=hack normalized to coop), tidy the URL bar via
  // replaceState so the address never shows a non-existent scene name.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = window.location.search;
    const parsed = parseUrl(raw);
    if (!sameState(stateRef.current, parsed)) setState(parsed);
    const tidy = toUrl(parsed);
    const currentPath = window.location.pathname + window.location.search;
    if (currentPath !== tidy) {
      window.history.replaceState({ scene: parsed.scene, params: parsed.params }, "", tidy);
    }
  }, []);

  // popstate (back/forward): re-parse
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPop = () => {
      const parsed = parseUrl(window.location.search);
      if (!sameState(stateRef.current, parsed)) setState(parsed);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  /**
   * Navigate to a new scene without a Next page transition. Deduped: tapping
   * the active nav button (e.g. Coop while already on Coop) is a no-op so we
   * don't fill the back-button history with identical entries.
   */
  const go = useCallback((scene: SceneId, params: Record<string, string> = {}) => {
    const next: SceneState = { scene, params };
    if (sameState(stateRef.current, next)) return;
    setState(next);
    if (typeof window !== "undefined") {
      window.history.pushState({ scene, params }, "", toUrl(next));
    }
  }, []);

  /** Replace the current scene (no history entry). */
  const replace = useCallback((scene: SceneId, params: Record<string, string> = {}) => {
    const next: SceneState = { scene, params };
    if (sameState(stateRef.current, next)) return;
    setState(next);
    if (typeof window !== "undefined") {
      window.history.replaceState({ scene, params }, "", toUrl(next));
    }
  }, []);

  return { state, go, replace };
}
