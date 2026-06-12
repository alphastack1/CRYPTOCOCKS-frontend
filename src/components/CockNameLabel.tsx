"use client";

import { useCockName, cockLabel } from "@/hooks/useCockName";

interface CockNameLabelProps {
  tokenId: bigint | number;
  /** Max characters for the name before truncating with "…". Default 8. */
  maxNameLen?: number;
  /** CSS class for the outer span. */
  className?: string;
  /** If true, only show name (no #id suffix). */
  nameOnly?: boolean;
}

/**
 * Displays a cock's on-chain name + #id.
 * Fetches the name via useCockName hook (cached).
 * Falls back to just "#id" if unnamed.
 */
export function CockNameLabel({ tokenId, maxNameLen = 8, className = "", nameOnly }: CockNameLabelProps) {
  const name = useCockName(tokenId);
  const label = nameOnly
    ? (name && name.length > (maxNameLen) ? name.slice(0, maxNameLen) + "…" : name) || `#${String(tokenId)}`
    : cockLabel(tokenId, name, { maxNameLen });
  return <span className={className} title={name ? `${name} #${String(tokenId)}` : `#${String(tokenId)}`}>{label}</span>;
}
