"use client";

import { usePublicClient } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { CONTRACT_ADDRESSES } from "@/config/contracts";
import { NFT_READ_ABI } from "@/abis";

/**
 * SessionStorage cache for cock images.
 * On-chain SVGs are immutable - once fetched, we never need to re-fetch.
 * This survives SPA navigations and page refreshes within the same tab.
 */
const CACHE_PREFIX = "cockImg_";

function getCached(tokenId: string): string | null {
  if (typeof sessionStorage === "undefined") return null;
  try {
    return sessionStorage.getItem(CACHE_PREFIX + tokenId);
  } catch {
    return null;
  }
}

function setCache(tokenId: string, imageUrl: string) {
  if (typeof sessionStorage === "undefined") return;
  try {
    sessionStorage.setItem(CACHE_PREFIX + tokenId, imageUrl);
  } catch {
    // Storage quota exceeded - silently ignore
  }
}

/** Returns image data URL for a cock NFT (from tokenURI JSON base64 image). */
export function useCockImage(tokenId: bigint | number | undefined) {
  const publicClient = usePublicClient({ chainId: CONTRACT_ADDRESSES.chainId });
  const id = tokenId === undefined ? undefined : BigInt(tokenId);
  const idStr = id?.toString();

  const { data: imageUrl = null, isLoading } = useQuery({
    queryKey: ["cockImage", idStr, publicClient?.chain?.id],
    queryFn: async (): Promise<string | null> => {
      if (!publicClient || id === undefined || !idStr) return null;

      // Check session cache first - avoids RPC call entirely
      const cached = getCached(idStr);
      if (cached) return cached;

      try {
        const tokenURI = (await publicClient.readContract({
          address: CONTRACT_ADDRESSES.NFT,
          abi: NFT_READ_ABI,
          functionName: "tokenURI",
          args: [id],
        })) as string;
        if (!tokenURI?.startsWith("data:application/json;base64,")) return null;
        const b64 = tokenURI.split(",")[1];
        if (!b64) return null;
        const json = JSON.parse(atob(b64)) as { image?: string };
        const img = json.image ?? null;

        // Persist to session cache so next navigation is instant
        if (img) setCache(idStr, img);
        return img;
      } catch {
        return null;
      }
    },
    enabled: Boolean(publicClient && id !== undefined),
    // On-chain SVGs are immutable - cache essentially forever
    staleTime: Infinity,
    gcTime: 24 * 60 * 60 * 1000, // keep in memory for 24h
    retry: 3,
    retryDelay: (attempt) => Math.min(1000 * Math.pow(2, attempt), 8000),
  });

  return { imageUrl, isLoading };
}
