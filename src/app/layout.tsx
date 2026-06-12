import type { Metadata } from "next";
import { Press_Start_2P } from "next/font/google";
import "./globals.css";
import { Web3Provider } from "@/components/Web3Provider";
import { WrongChainBanner } from "@/components/WrongChainBanner";
import { ToastProvider } from "@/components/ToastProvider";
import { PageLoadingBar } from "@/components/PageLoadingBar";

const pressStart2P = Press_Start_2P({
  weight: "400",
  variable: "--font-snes",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://cryptococks.fun"),
  title: "CryptoCocks - Hatch. Train. Fight. Bet.",
  description:
    "On-chain rooster game on Mantle. Hatch a cock, train it daily, send it to the arena. Winner takes the loser's MNT - the loser burns forever. Commit-reveal combat, betting pools, perma-death.",
  icons: {
    icon: [
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
  openGraph: {
    title: "CryptoCocks - Hatch. Train. Fight. Bet.",
    description:
      "Pixel-art rooster pets on Mantle. Daily care, secret-move combat, betting pools. Winner takes the loser's MNT - loser burns on chain forever.",
    url: "https://cryptococks.fun",
    siteName: "CryptoCocks",
    // v=3 cache-bust forces X/FB/etc to refetch the OG card. Bump on visual redesigns.
    images: [{ url: "/api/og?v=3", width: 1200, height: 630, alt: "CryptoCocks - Hatch, Train, Fight, Bet" }],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "CryptoCocks - Hatch. Train. Fight. Bet.",
    description:
      "Pixel-art rooster pets on Mantle. Daily care, secret-move combat, betting pools. Winner takes the loser's MNT - loser burns on chain forever.",
    images: ["/api/og?v=3"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${pressStart2P.variable} font-snes antialiased`}
        suppressHydrationWarning
      >
        <Web3Provider>
          <ToastProvider>
            <PageLoadingBar />
            <WrongChainBanner />
            {children}
          </ToastProvider>
        </Web3Provider>
      </body>
    </html>
  );
}
