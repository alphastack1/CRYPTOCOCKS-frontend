"use client";

import { usePublicClient } from "wagmi";
import { useQuery } from "@tanstack/react-query";
import { CONTRACT_ADDRESSES } from "@/config/contracts";
import { NFT_READ_ABI } from "@/abis";
import { STALE_TIME_MS } from "@/config/app-config";

/** Returns the on-chain display name for a cock NFT. */
export function useCockName(tokenId: bigint | number | undefined) {
  const publicClient = usePublicClient({ chainId: CONTRACT_ADDRESSES.chainId });
  const id = tokenId === undefined ? undefined : BigInt(tokenId);

  const { data: name = null } = useQuery({
    queryKey: ["cockName", id?.toString(), publicClient?.chain?.id],
    queryFn: async (): Promise<string | null> => {
      if (!publicClient || id === undefined) return null;
      try {
        const raw = await publicClient.readContract({
          address: CONTRACT_ADDRESSES.NFT,
          abi: NFT_READ_ABI,
          functionName: "cockNames",
          args: [id],
        });
        const s = raw as string;
        return s && s.trim().length > 0 ? s : null;
      } catch {
        return null;
      }
    },
    enabled: Boolean(publicClient && id !== undefined),
    staleTime: STALE_TIME_MS,
    retry: 1,
  });

  return name;
}

/** Truncate a cock name for compact display. Shows full name ≤ maxLen, else abbreviates. */
export function truncateName(name: string | null | undefined, maxLen = 8): string {
  if (!name || name.trim().length === 0) return "";
  if (name.length <= maxLen) return name;
  return name.slice(0, maxLen) + "…";
}

/** Format a cock label: shows name (truncated) if available, always includes #id. */
export function cockLabel(
  tokenId: bigint | number,
  name: string | null | undefined,
  opts?: { maxNameLen?: number }
): string {
  const id = `#${String(tokenId)}`;
  const short = truncateName(name, opts?.maxNameLen ?? 8);
  return short ? `${short} ${id}` : id;
}
