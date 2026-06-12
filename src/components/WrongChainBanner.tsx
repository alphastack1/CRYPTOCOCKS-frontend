"use client";

import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { useAccount, useSwitchChain } from "wagmi";
import { CONTRACT_ADDRESSES, NETWORK_META } from "@/config/contracts";
import { NETWORK_NAME } from "@/config/app-config";

/** Pure-content routes with zero wallet interaction. The wrong-network
 *  banner is just noise here (the user can't / needn't do anything on
 *  chain), so we suppress it. */
const NO_CHAIN_BANNER_ROUTES = ["/whitepaper"];

const LOG = (msg: string, data?: Record<string, unknown>) => {
  if (typeof window === "undefined") return;
  console.log(`[CRYPTOCOCKS] ${msg}`, data ?? "");
};

/** EIP-3085 chain params for Mantle Sepolia / Mainnet. Used when the wallet
 *  doesn't have the chain yet (Trust Wallet, fresh MetaMask) so we can add
 *  it before switching instead of failing with "no assets found". */
function chainAddParams() {
  const idHex = "0x" + CONTRACT_ADDRESSES.chainId.toString(16);
  return {
    chainId: idHex,
    chainName: NETWORK_META.name || "Mantle Sepolia",
    nativeCurrency: { name: "Mantle", symbol: "MNT", decimals: 18 },
    rpcUrls: [NETWORK_META.rpc || "https://rpc.sepolia.mantle.xyz"],
    blockExplorerUrls: [NETWORK_META.explorer || "https://sepolia.mantlescan.xyz"],
  };
}

export function WrongChainBanner() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Use the wallet's actual chainId, not wagmi's configured one - useChainId()
  // returns the latter (always 5003 here) which makes the banner never fire.
  // useAccount().chainId returns the wallet's actual chain or undefined when disconnected.
  const pathname = usePathname();
  const { chainId, isConnected } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const [busy, setBusy] = useState(false);
  const [needsManual, setNeedsManual] = useState(false);
  const expectedChainId = CONTRACT_ADDRESSES.chainId;
  const isWrongChain = mounted && isConnected && chainId !== expectedChainId;
  const suppressed = NO_CHAIN_BANNER_ROUTES.some((r) => pathname?.startsWith(r));

  if (!mounted || suppressed || !isWrongChain) return null;

  // Chainlist deep-link for the active chain — the universal escape hatch
  // when a wallet refuses programmatic add/switch.
  const chainlistUrl = `https://chainlist.org/chain/${expectedChainId}`;

  const handleSwitch = async () => {
    LOG("User requested chain switch", { from: chainId, to: expectedChainId });
    setBusy(true);
    setNeedsManual(false);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const eth = (typeof window !== "undefined" ? (window as any).ethereum : undefined);

    try {
      // 1. Try the plain wagmi switch first (works if the chain is already
      //    in the wallet). switchChainAsync rejects on failure so we can
      //    fall through to the manual add path.
      await switchChainAsync({ chainId: expectedChainId });
      setBusy(false);
      return;
    } catch (err: unknown) {
      // 4902 = "chain not added". Trust Wallet often gives a generic error
      // (or silently does nothing) here instead, so we don't gate on the
      // code — we just attempt the add path whenever the switch fails.
      LOG("switchChain failed, attempting wallet_addEthereumChain", { err: String(err) });
    }

    // 2. Fall back to raw EIP-3085 add-then-switch via the injected provider.
    if (eth?.request) {
      try {
        await eth.request({
          method: "wallet_addEthereumChain",
          params: [chainAddParams()],
        });
        // Some wallets auto-switch after add; others need an explicit switch.
        try {
          await eth.request({
            method: "wallet_switchEthereumChain",
            params: [{ chainId: chainAddParams().chainId }],
          });
        } catch { /* add succeeded; wallet may switch on its own */ }
        setBusy(false);
        return;
      } catch (addErr) {
        LOG("wallet_addEthereumChain failed", { err: String(addErr) });
      }
    }

    // 3. Last resort: point the user at Chainlist to add it manually.
    setNeedsManual(true);
    setBusy(false);
  };

  return (
    <div
      role="alert"
      className="bg-amber-500/20 border-b border-amber-500/50 px-4 py-2 text-center text-amber-200 text-sm font-medium"
    >
      You are on the wrong network. CryptoCocks runs on {NETWORK_NAME}.
      {!needsManual ? (
        <button
          type="button"
          onClick={handleSwitch}
          disabled={busy}
          className="ml-2 underline font-bold hover:no-underline disabled:opacity-50"
        >
          {busy ? "Switching…" : `Switch to ${NETWORK_NAME}`}
        </button>
      ) : (
        <span className="ml-2">
          Your wallet couldn&apos;t add it automatically.{" "}
          <a
            href={chainlistUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline font-bold hover:no-underline"
          >
            Add {NETWORK_NAME} via Chainlist ↗
          </a>
        </span>
      )}
    </div>
  );
}
