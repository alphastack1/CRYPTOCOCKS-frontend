"use client";

import { useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useAccount, usePublicClient, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { Navbar } from "@/components/Navbar";
import { CONTRACT_ADDRESSES, ECONOMICS } from "@/config/contracts";
import { STALE_TIME_MS, QUERY_RETRY_COUNT, QUERY_RETRY_DELAY_MS } from "@/config/app-config";
import { NFT_READ_ABI } from "@/abis";
import { CocksArenaABI } from "@/abis";
import { useMyTokenIds } from "@/hooks/useMyTokenIds";
import Link from "next/link";
import { useToast } from "@/components/ToastProvider";
import { CockCard } from "@/components/CockCard";
import { NextStepBanner } from "@/components/NextStepBanner";

export default function ClubContent() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isConnected } = useAccount();
  const publicClient = usePublicClient({ chainId: CONTRACT_ADDRESSES.chainId });
  const { tokenIds, isLoading: loadingIds } = useMyTokenIds();
  const { toast } = useToast();
  const { writeContract, data: txHash, isPending: isCreating, error: createError } = useWriteContract();
  const { isSuccess: createSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  useEffect(() => {
    if (createError) toast(createError.message || "Create challenge failed", "error");
  }, [createError, toast]);

  // TX submitted - show pending toast so user knows it's being confirmed
  const isTxPending = Boolean(txHash && !createSuccess && !createError);
  useEffect(() => {
    if (txHash && !createSuccess) {
      toast("Challenge TX submitted - waiting for confirmation…", "info");
    }
  }, [txHash, createSuccess, toast]);

  const tokenIdsKey = useMemo(() => tokenIds.map(String), [tokenIds.length, tokenIds.join(",")]);

  const { data: cocks = [], isLoading: loadingCocks } = useQuery({
    queryKey: ["myCocksData", tokenIdsKey, publicClient?.chain?.id],
    queryFn: async (): Promise<{ tokenId: bigint; lockedEth: bigint; level: number; inBattle: boolean; tokenURI?: string }[]> => {
      if (!publicClient || tokenIds.length === 0) {
        if (typeof window !== "undefined") {
          console.log("[CRYPTOCOCKS] myCocksData: skip - no publicClient or tokenIds", { publicClient: !!publicClient, tokenIdsLength: tokenIds.length });
        }
        return [];
      }
      if (typeof window !== "undefined") {
        console.log("[CRYPTOCOCKS] myCocksData: fetching cocks for", tokenIds.map(String));
      }
      const list = await Promise.all(
        tokenIds.map(async (tokenId) => {
          try {
            const raw = (await publicClient.readContract({
              address: CONTRACT_ADDRESSES.NFT,
              abi: NFT_READ_ABI,
              functionName: "cocks",
              args: [tokenId],
            })) as unknown;
            // viem can return tuple as array (0=lockedEth, 1=seed, 2=level, 3=inBattle, 4=wins per our ABI order)
            const lockedEth = Array.isArray(raw) ? raw[0] : (raw as { lockedEth?: bigint }).lockedEth;
            const level = Array.isArray(raw) ? raw[2] : (raw as { level?: number }).level;
            const inBattle = Array.isArray(raw) ? raw[3] : (raw as { inBattle?: boolean }).inBattle;
            if (lockedEth === undefined) return null;
            let tokenURI: string | undefined;
            try {
              tokenURI = (await publicClient.readContract({
                address: CONTRACT_ADDRESSES.NFT,
                abi: NFT_READ_ABI,
                functionName: "tokenURI",
                args: [tokenId],
              })) as string;
            } catch (uriErr) {
              if (typeof window !== "undefined") {
                console.warn("[CRYPTOCOCKS] myCocksData: tokenURI failed for", String(tokenId), (uriErr as Error)?.message ?? uriErr);
              }
            }
            return {
              tokenId,
              lockedEth: lockedEth as bigint,
              level: Number(level ?? 0),
              inBattle: Boolean(inBattle),
              tokenURI,
            };
          } catch (err) {
            if (typeof window !== "undefined") {
              console.warn("[CRYPTOCOCKS] myCocksData: cocks() failed for tokenId", String(tokenId), (err as Error)?.message ?? err);
            }
            return null;
          }
        })
      );
      const filtered = list.filter(Boolean) as { tokenId: bigint; lockedEth: bigint; level: number; inBattle: boolean; tokenURI?: string }[];
      if (typeof window !== "undefined") {
        console.log("[CRYPTOCOCKS] myCocksData: got", filtered.length, "cocks (requested", tokenIds.length, ")");
      }
      return filtered;
    },
    enabled: Boolean(publicClient && tokenIds.length > 0),
    staleTime: STALE_TIME_MS,
    retry: QUERY_RETRY_COUNT,
    retryDelay: (attemptIndex) => QUERY_RETRY_DELAY_MS * Math.pow(2, attemptIndex),
  });

  const handleSendToArena = (cockTokenId: bigint) => {
    writeContract({
      address: CONTRACT_ADDRESSES.ARENA,
      abi: CocksArenaABI as unknown as readonly unknown[],
      functionName: "createChallenge",
      args: [cockTokenId],
    });
  };

  useEffect(() => {
    if (createSuccess) {
      toast("Challenge created! Heading to the arena…", "success");
      queryClient.invalidateQueries({ queryKey: ["arenaChallenges"] });
      queryClient.invalidateQueries({ queryKey: ["myTokenIds"] });
      router.push("/arena");
    }
  }, [createSuccess, queryClient, router, toast]);

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] sunburst-bg">
        <Navbar />
        <main className="max-w-4xl mx-auto px-4 py-12 text-center">
          <h1 className="header-arcade italic text-[var(--accent-gold)] mb-8">COCK CLUB</h1>
          <div className="panel-retro p-8 inline-block">
            <p className="text-[10px] uppercase tracking-widest text-[var(--accent-gold)] animate-pulse">INSERT COIN TO ENTER THE CLUB</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] sunburst-bg relative overflow-hidden">
      <div className="scanlines"></div>
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 py-8 sm:py-12 relative z-10">
        <div className="flex flex-wrap justify-between items-end mb-10 sm:mb-16 gap-4">
          <div>
            <h1 className="header-arcade italic text-[var(--accent-gold)] mb-2">COCK CLUB</h1>
            <p className="text-[8px] uppercase tracking-[0.4em] text-[var(--text-muted)]">YOUR FIGHTERS &middot; TRAIN &middot; CARE &middot; COMMAND</p>
          </div>
          <div className="panel-inset p-3">
            <p className="text-[10px] font-black uppercase text-[var(--accent-gold)]">
              {cocks.length} COCK{cocks.length === 1 ? "" : "S"} IN THE CLUB
            </p>
          </div>
        </div>

        {loadingIds || loadingCocks ? (
          <div className="h-64 flex items-center justify-center">
            <p className="text-[10px] uppercase tracking-[0.5em] text-[var(--accent-gold)] animate-flicker">LOADING THE CLUB...</p>
          </div>
        ) : cocks.length === 0 ? (
          <div className="panel-retro p-12 text-center max-w-2xl mx-auto">
            <p className="text-[10px] uppercase tracking-widest text-[var(--text-secondary)] mb-8">
              THE CLUB IS EMPTY. HATCH YOUR FIRST COCK.
            </p>
            <Link href="/mint" className="btn-retro">
              HATCH A COCK
            </Link>
          </div>
        ) : (
          <>
            <div className={`grid gap-6 sm:gap-8 ${
              cocks.length === 1
                ? "max-w-md mx-auto"
                : cocks.length === 2
                  ? "sm:grid-cols-2 max-w-3xl mx-auto"
                  : "sm:grid-cols-2 lg:grid-cols-3"
            }`}>
              {cocks.map((cock) => {
                const imageDataUrl = cock.tokenURI?.startsWith("data:application/json;base64,")
                  ? (() => {
                      try {
                        const b64 = cock.tokenURI!.split(",")[1];
                        if (!b64) return null;
                        const json = JSON.parse(atob(b64)) as { image?: string };
                        return json.image ?? null;
                      } catch {
                        return null;
                      }
                    })()
                  : null;
                return (
                  <CockCard
                    key={String(cock.tokenId)}
                    cock={cock}
                    imageDataUrl={imageDataUrl}
                    onSendToArena={handleSendToArena}
                    isCreating={isCreating}
                    isTxPending={isTxPending}
                  />
                );
              })}
            </div>

            {/* Journey breadcrumb: guide user to next step */}
            <div className="mt-8">
              {cocks.some((c) => c.inBattle) ? (
                <NextStepBanner
                  step="3"
                  label="WATCH THE ARENA"
                  detail="One of your cocks is fighting - set moves or watch the action"
                  href="/arena"
                  accent="red"
                />
              ) : (
                <NextStepBanner
                  step="2"
                  label="VIEW THE ARENA"
                  detail="Watch live battles or click a cock above to train and care for it"
                  href="/arena"
                  accent="gold"
                />
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
