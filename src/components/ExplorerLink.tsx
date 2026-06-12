"use client";

import { EXPLORER_BASE_URL } from "@/config/app-config";

type ExplorerKind = "address" | "tx" | "token";

interface ExplorerLinkProps {
  kind: ExplorerKind;
  value: string;
  label?: string;
  className?: string;
  /** For ERC721 token links */
  tokenContract?: string;
}

function buildUrl(kind: ExplorerKind, value: string, tokenContract?: string) {
  if (kind === "tx") return `${EXPLORER_BASE_URL}/tx/${value}`;
  if (kind === "address") return `${EXPLORER_BASE_URL}/address/${value}`;
  if (kind === "token" && tokenContract) return `${EXPLORER_BASE_URL}/token/${tokenContract}/instance/${value}`;
  return `${EXPLORER_BASE_URL}`;
}

export function ExplorerLink({ kind, value, label, className = "", tokenContract }: ExplorerLinkProps) {
  const href = buildUrl(kind, value, tokenContract);
  const text = label ?? "View on Explorer";
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1 text-[8px] uppercase tracking-widest text-[var(--text-muted)] hover:text-[var(--accent-gold)] ${className}`}
    >
      {text}
    </a>
  );
}
