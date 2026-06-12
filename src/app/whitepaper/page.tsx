import type { Metadata } from "next";
import { EB_Garamond, JetBrains_Mono } from "next/font/google";
import { WhitepaperContent } from "./WhitepaperContent";

// Beautiful old-style serif (and matching mono) — only loaded for /whitepaper.
const garamond = EB_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-wp-serif",
  display: "swap",
});
const jbMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-wp-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Whitepaper — CryptoCocks",
  description:
    "CryptoCocks Whitepaper v1.0: a permadeath cockfighting game where NFT value is earned, not bought. Specifies the mint, care, commit-reveal combat, parimutuel betting, and burn-on-loss systems.",
  openGraph: {
    title: "CryptoCocks Whitepaper v1.0",
    description:
      "A permadeath cockfighting game where NFT value is earned, not bought. Mint, raise, battle, bet, die.",
    url: "https://cryptococks.fun/whitepaper",
    siteName: "CryptoCocks",
    images: [{ url: "/api/og", width: 1200, height: 630, alt: "CryptoCocks Whitepaper" }],
    type: "article",
  },
  twitter: {
    card: "summary_large_image",
    title: "CryptoCocks Whitepaper v1.0",
    description:
      "A permadeath cockfighting game where NFT value is earned, not bought.",
    images: ["/api/og"],
  },
};

export default function WhitepaperPage() {
  return (
    <div className={`${garamond.variable} ${jbMono.variable}`}>
      <WhitepaperContent />
    </div>
  );
}
