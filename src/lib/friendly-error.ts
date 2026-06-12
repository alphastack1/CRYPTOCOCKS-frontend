import { NETWORK_NAME } from "@/config/app-config";

/** Short, user-friendly error message instead of raw viem/wagmi dump. */
export function friendlyError(message: string | undefined): string {
  if (!message) return "Transaction failed. Try again.";
  const m = message.toLowerCase();
  if (m.includes("user rejected") || m.includes("rejected the request")) return "You declined the transaction.";
  if (m.includes("wrong network") || m.includes("chain") || m.includes("network")) return `Switch to ${NETWORK_NAME}, then try again.`;
  if (m.includes("insufficient funds")) return "Not enough MNT for the stake + fee.";
  if (m.includes("execution reverted")) return "Transaction failed on-chain. Try again.";
  if (m.includes("nonce")) return "Transaction conflict - try again.";
  if (m.includes("already resolved")) return "This battle was already resolved.";
  if (message.length > 140) return message.slice(0, 137).trim() + "...";
  return message;
}
