"use client";

/**
 * Cock detail scene — the "card" you reach by tapping the HUD CockCard
 * (or a Vault tile / a Pecking-Order row). Shows everything about ONE
 * fighter in the new SNES panel-bevel style instead of bouncing the
 * player out to the legacy /cock/[id] webpage:
 *
 *   1. Hero: big sprite on its on-chain BG color, name, #id, LV +
 *      alignment chips, IN BATTLE / READY, life-bond MNT.
 *   2. Vitals: Mood / Energy / Grit bars (post-decay effective stats).
 *   3. Traits: Body Color · Headgear · Background · Pattern (decoded
 *      from the on-chain tokenURI attributes).
 *   4. Record: W–L tally + the recent battle rows.
 *   5. Actions: Send to Arena (owner, not in battle), Care, Full page.
 *
 * Which cock? `state.params.id` if present, else the active cock from
 * useActiveCock — so the HUD tap "just shows my guy".
 */
import { useMemo } from "react";
import { useAccount, usePublicClient, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatEther } from "viem";
import Link from "next/link";
import { useGameState } from "@/hooks/useGameState";
import { useActiveCock } from "@/hooks/useActiveCock";
import { useBattleHistory } from "@/hooks/useBattleHistory";
import { CockSprite } from "../CockSprite";
import { BackdropVault } from "../backdrops/BackdropVault";
import {
  CONTRACT_ADDRESSES, ALIGNMENT_LABELS, ALIGNMENT_CODES, ALIGNMENT_COLORS,
} from "@/config/contracts";
import { STALE_TIME_MS, REFETCH_INTERVAL_MS } from "@/config/app-config";
import { NFT_READ_ABI, CARE_READ_ABI, CocksArenaABI } from "@/abis";
import { cockBgColor } from "@/sprites/render";

interface CockDetail {
  exists: boolean;
  owner: string;
  name: string;
  seed: string;
  level: number;
  inBattle: boolean;
  lockedEth: bigint;
  mood: number;
  energy: number;
  grit: number;
  alignment: number | null;
  bodyColor: string | null;
  headgear: string | null;
  background: string | null;
  pattern: string | null;
}

export function SceneCock() {
  const { state, go } = useGameState();
  const { address } = useAccount();
  const publicClient = usePublicClient({ chainId: CONTRACT_ADDRESSES.chainId });
  const queryClient = useQueryClient();

  // Which cock: explicit ?id wins, else the player's active fighter.
  const { cock: activeCock } = useActiveCock();
  const rawId = state.params.id;
  const tokenId: bigint | null = useMemo(() => {
    if (rawId !== undefined && rawId !== "") {
      try { return BigInt(rawId); } catch { return null; }
    }
    return activeCock ? activeCock.tokenId : null;
  }, [rawId, activeCock]);

  const { history, wins, losses } = useBattleHistory(tokenId ?? undefined);

  const { data: detail, isLoading } = useQuery({
    queryKey: ["sceneCock", String(tokenId ?? ""), CONTRACT_ADDRESSES.chainId],
    queryFn: async (): Promise<CockDetail | null> => {
      if (!publicClient || tokenId === null) return null;
      const calls = [
        { address: CONTRACT_ADDRESSES.NFT, abi: NFT_READ_ABI, functionName: "ownerOf" as const, args: [tokenId] as const },
        { address: CONTRACT_ADDRESSES.NFT, abi: NFT_READ_ABI, functionName: "cocks" as const, args: [tokenId] as const },
        { address: CONTRACT_ADDRESSES.NFT, abi: NFT_READ_ABI, functionName: "cockNames" as const, args: [tokenId] as const },
        { address: CONTRACT_ADDRESSES.NFT, abi: NFT_READ_ABI, functionName: "alignment" as const, args: [tokenId] as const },
        { address: CONTRACT_ADDRESSES.NFT, abi: NFT_READ_ABI, functionName: "tokenURI" as const, args: [tokenId] as const },
        { address: CONTRACT_ADDRESSES.CARE, abi: CARE_READ_ABI, functionName: "getEffectiveStats" as const, args: [tokenId] as const },
      ];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const res = await publicClient.multicall({ contracts: calls as any, allowFailure: true });
      const r = (i: number) => res[i];
      const owner = r(0) && r(0)!.status === "success" ? (r(0)!.result as string) : null;
      if (!owner) return { exists: false } as CockDetail;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const c = (r(1) && r(1)!.status === "success" ? r(1)!.result : null) as any;
      const name = r(2) && r(2)!.status === "success" ? String(r(2)!.result) : `#${tokenId}`;
      const alignment = r(3) && r(3)!.status === "success" ? Number(r(3)!.result) : null;
      const tokenURI = r(4) && r(4)!.status === "success" ? String(r(4)!.result) : null;
      const eff = r(5) && r(5)!.status === "success" ? (r(5)!.result as readonly unknown[]) : null;

      const lockedEth = (c?.lockedEth ?? c?.[0] ?? 0n) as bigint;
      const seed = (c?.seed ?? c?.[1] ?? "") as string;
      const level = Number(c?.level ?? c?.[2] ?? 1);
      const inBattle = Boolean(c?.inBattle ?? c?.[3] ?? false);
      const mood = eff ? Number(eff[0]) : Number(c?.mood ?? c?.[4] ?? 50);
      const energy = eff ? Number(eff[1]) : Number(c?.energy ?? c?.[5] ?? 50);
      const grit = eff ? Number(eff[2]) : Number(c?.grit ?? c?.[6] ?? 50);

      let bodyColor: string | null = null;
      let headgear: string | null = null;
      let background: string | null = null;
      let pattern: string | null = null;
      if (tokenURI?.startsWith("data:application/json;base64,")) {
        try {
          const b64 = tokenURI.split(",")[1];
          if (b64) {
            const json = JSON.parse(atob(b64)) as {
              attributes?: Array<{ trait_type?: string; value?: string | number }>;
            };
            for (const a of json.attributes ?? []) {
              const v = typeof a.value === "string" ? a.value : String(a.value ?? "");
              if (a.trait_type === "Body Color") bodyColor = v;
              else if (a.trait_type === "Headgear") headgear = v;
              else if (a.trait_type === "Background") background = v;
              else if (a.trait_type === "Pattern") pattern = v;
            }
          }
        } catch { /* swallow */ }
      }

      return {
        exists: true,
        owner,
        name,
        seed,
        level,
        inBattle,
        lockedEth,
        mood,
        energy,
        grit,
        alignment,
        bodyColor,
        headgear,
        background,
        pattern,
      };
    },
    enabled: Boolean(publicClient && tokenId !== null),
    staleTime: STALE_TIME_MS,
    refetchInterval: REFETCH_INTERVAL_MS,
  });

  const { writeContract, data: txHash, isPending: isCreating } = useWriteContract();
  const { isSuccess: createSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  const isOwner = Boolean(
    address && detail?.exists && detail.owner &&
    detail.owner.toLowerCase() === address.toLowerCase()
  );

  if (createSuccess) {
    queryClient.invalidateQueries({ queryKey: ["arenaChallenges"] });
    queryClient.invalidateQueries({ queryKey: ["sceneCock", String(tokenId)] });
    queueMicrotask(() => go("arena"));
  }

  const sendToArena = () => {
    if (tokenId === null || !isOwner) return;
    writeContract({
      address: CONTRACT_ADDRESSES.ARENA,
      abi: CocksArenaABI as unknown as readonly unknown[],
      functionName: "createChallenge",
      args: [tokenId],
    });
  };

  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0"><BackdropVault /></div>

      {/* Title strip */}
      <div className="absolute top-3 md:top-[80px] left-0 right-0 z-10 text-center pointer-events-none">
        <p className="gs-scene-title text-[16px] sm:text-[20px] tracking-[0.3em]">
          Fighter Card
        </p>
        <p className="text-[7px] uppercase tracking-[0.3em] text-[var(--text-muted)] mt-1">
          {tokenId !== null ? `#${tokenId}` : "no fighter selected"}
        </p>
      </div>

      <div className="absolute left-0 right-0 gs-scene-top gs-scene-dock z-10 overflow-y-auto px-3">
        <div className="space-y-3 pb-3 max-w-2xl mx-auto">
          {tokenId === null && (
            <div className="gs-panel text-center py-6 px-3 space-y-2">
              <p className="gs-scene-title text-[13px] tracking-[0.3em]">No fighter selected</p>
              <p className="text-[8px] uppercase tracking-widest text-[var(--text-muted)]">
                Hatch one or pick a fighter from the Vault.
              </p>
              <button type="button" onClick={() => go("vault")} className="gs-btn gs-btn-gold mt-2 px-4 py-2 text-[10px]">
                Open Vault
              </button>
            </div>
          )}

          {tokenId !== null && isLoading && !detail && (
            <div className="gs-panel p-6 text-center">
              <p className="gs-scene-title text-[11px] tracking-[0.5em] animate-pulse">
                Reading the card…
              </p>
            </div>
          )}

          {tokenId !== null && detail && !detail.exists && (
            <div className="gs-panel text-center py-6 px-3 space-y-2">
              <p className="gs-scene-title text-[13px] tracking-[0.3em]" style={{ color: "var(--accent-red)" }}>
                Fighter not found
              </p>
              <p className="text-[8px] uppercase tracking-widest text-[var(--text-muted)]">
                #{tokenId} doesn&apos;t exist or has burned.
              </p>
            </div>
          )}

          {tokenId !== null && detail?.exists && (
            <>
              <HeroPanel detail={detail} tokenId={tokenId} />
              <VitalsPanel detail={detail} />
              <TraitsPanel detail={detail} />
              <RecordPanel wins={wins} losses={losses} history={history} onPickBattle={(id) => go("battle", { id })} />

              {/* Actions */}
              <div className="space-y-2">
                {isOwner && !detail.inBattle && (
                  <button
                    type="button"
                    onClick={sendToArena}
                    disabled={isCreating}
                    className="gs-btn w-full h-[48px] text-[12px]"
                  >
                    {isCreating ? "SIGN IN WALLET…" : "⚔ Send to Arena"}
                  </button>
                )}
                {isOwner && detail.inBattle && (
                  <div className="gs-btn gs-btn-muted w-full h-[44px] text-[11px] cursor-default">
                    Currently in a battle
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => go("coop")}
                    className="gs-btn gs-btn-ghost flex-1 h-[40px] text-[10px]"
                  >
                    ◀ Back to Coop
                  </button>
                  <Link
                    href={`/cock/${tokenId}`}
                    className="gs-btn gs-btn-ghost h-[40px] flex items-center px-3 text-[10px] text-[var(--accent-gold)] no-underline"
                    title="Open the legacy full-page view (chat, care log)"
                  >
                    ↗ Full page
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function HeroPanel({ detail, tokenId }: { detail: CockDetail; tokenId: bigint }) {
  const bg = detail.seed ? cockBgColor(detail.seed, tokenId) : "#1a1a1a";
  const align = detail.alignment;
  const alignCode = align !== null && align >= 0 && align < ALIGNMENT_CODES.length ? ALIGNMENT_CODES[align] : null;
  const alignColor = align !== null && align >= 0 && align < ALIGNMENT_COLORS.length ? ALIGNMENT_COLORS[align] : null;
  return (
    <div className="gs-panel p-3 sm:p-4">
      <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-3 sm:gap-4 items-start">
        <div
          className="relative mx-auto sm:mx-0 gs-tile-border overflow-hidden"
          style={{ width: 150, height: 150, background: bg }}
        >
          {detail.seed
            ? <CockSprite seed={detail.seed} tokenId={tokenId} size={150} mode="idle" shadow={false} />
            : <div className="absolute inset-0 flex items-center justify-center text-[8px] text-[var(--text-muted)]">no seed</div>}
        </div>
        <div className="space-y-2 min-w-0">
          <p className="gs-scene-title text-[16px] tracking-[0.14em] truncate" title={detail.name}>
            {detail.name}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[8px] font-black px-1.5 py-0.5 bg-[var(--accent-red)] text-white border-2 border-black shadow-[1px_1px_0_0_#000]">
              LV {detail.level}
            </span>
            {alignCode && alignColor && (
              <span
                className="text-[8px] font-black px-1.5 py-0.5 border-2 border-black shadow-[1px_1px_0_0_#000]"
                style={{ background: alignColor.bg, color: alignColor.fg }}
                title={align !== null ? ALIGNMENT_LABELS[align] : undefined}
              >
                {alignCode}
              </span>
            )}
            {detail.inBattle ? (
              <span className="text-[8px] font-black px-1.5 py-0.5 bg-[var(--accent-red)] text-white border-2 border-black shadow-[1px_1px_0_0_#000] animate-pulse">
                IN BATTLE
              </span>
            ) : (
              <span className="text-[8px] font-black px-1.5 py-0.5 bg-[var(--accent-gold)] text-black border-2 border-black shadow-[1px_1px_0_0_#000]">
                READY
              </span>
            )}
          </div>
          <p className="text-[9px] font-black uppercase tracking-wider text-[var(--text-secondary)]">
            Life bond:{" "}
            <span className="text-[var(--accent-gold)]">
              {parseFloat(formatEther(detail.lockedEth)).toFixed(3)} MNT
            </span>
          </p>
          <p className="text-[7px] uppercase tracking-widest text-[var(--text-muted)]">
            Owner <span className="font-mono">{detail.owner.slice(0, 6)}…{detail.owner.slice(-4)}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

function VitalsPanel({ detail }: { detail: CockDetail }) {
  return (
    <div className="gs-panel p-3">
      <p className="text-[8px] font-black uppercase tracking-[0.3em] text-[var(--text-muted)] mb-2">
        Vitals
      </p>
      <div className="space-y-2">
        <StatBar label="Mood"   value={detail.mood}   color="var(--accent-blue,#00a2ff)" />
        <StatBar label="Energy" value={detail.energy} color="var(--accent-gold)" />
        <StatBar label="Grit"   value={detail.grit}   color="var(--accent-red)" />
      </div>
    </div>
  );
}

function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div>
      <div className="flex justify-between items-baseline text-[8px] font-black uppercase tracking-wider mb-1">
        <span className="text-[var(--text-muted)]">{label}</span>
        <span className="text-white">{pct}/100</span>
      </div>
      <div className="gs-panel-inset h-3 overflow-hidden">
        <div className="h-full transition-all duration-300" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

function TraitsPanel({ detail }: { detail: CockDetail }) {
  const traits: Array<[string, string | null]> = [
    ["Body", detail.bodyColor],
    ["Headgear", detail.headgear],
    ["Background", detail.background],
    ["Pattern", detail.pattern],
  ];
  const known = traits.filter(([, v]) => v);
  if (known.length === 0) return null;
  return (
    <div className="gs-panel p-3">
      <p className="text-[8px] font-black uppercase tracking-[0.3em] text-[var(--text-muted)] mb-2">
        Traits
      </p>
      <div className="grid grid-cols-2 gap-2">
        {known.map(([k, v]) => (
          <div key={k} className="gs-panel-inset px-2 py-1.5">
            <p className="text-[7px] font-black uppercase tracking-widest text-[var(--text-muted)]">{k}</p>
            <p className="text-[10px] font-black text-[var(--accent-gold)] truncate" title={v ?? ""}>{v}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function RecordPanel({
  wins, losses, history, onPickBattle,
}: {
  wins: number;
  losses: number;
  history: ReadonlyArray<{ challengeId: bigint; won: boolean; moveSummary: string }>;
  onPickBattle: (id: string) => void;
}) {
  return (
    <div className="gs-panel p-3">
      <div className="flex items-center justify-between mb-2">
        <p className="text-[8px] font-black uppercase tracking-[0.3em] text-[var(--text-muted)]">
          Record
        </p>
        <p className="text-[10px] font-black">
          <span className="text-[var(--accent-gold)]">{wins}W</span>
          <span className="text-[var(--text-muted)]"> · </span>
          <span className="text-[var(--accent-red)]">{losses}L</span>
        </p>
      </div>
      {history.length === 0 ? (
        <p className="gs-panel-inset text-center py-3 text-[8px] uppercase tracking-widest text-[var(--text-muted)]">
          No battles fought yet
        </p>
      ) : (
        <div className="space-y-1.5">
          {history.slice(0, 8).map((h) => (
            <button
              key={h.challengeId.toString()}
              type="button"
              onClick={() => onPickBattle(h.challengeId.toString())}
              className="gs-panel-inset w-full flex items-center gap-2 px-2 py-1.5 text-left hover:brightness-125 transition-all"
            >
              <span
                className="text-[7px] font-black uppercase px-1.5 py-0.5 border-2 border-black shadow-[1px_1px_0_0_#000] shrink-0"
                style={{ background: h.won ? "var(--accent-gold)" : "var(--accent-red)", color: h.won ? "#000" : "#fff" }}
              >
                {h.won ? "WON" : "LOST"}
              </span>
              <span className="text-[9px] font-black text-[var(--text-primary)] shrink-0">
                #{h.challengeId.toString()}
              </span>
              <span className="text-[8px] text-[var(--text-muted)] uppercase tracking-wider truncate flex-1">
                {h.moveSummary}
              </span>
              <span className="text-[9px] text-[var(--accent-gold)] shrink-0">▸</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
