/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    optimizePackageImports: ["wagmi", "viem", "lucide-react"],
  },
  async headers() {
    return [
      {
        // OG image route must allow cross-origin fetching (for X/Twitter/FB crawlers)
        source: "/api/og",
        headers: [
          { key: "Cross-Origin-Resource-Policy", value: "cross-origin" },
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Cache-Control", value: "public, max-age=3600, s-maxage=3600" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // Legacy URLs: page was renamed twice during Half-2:
      //   /my-cocks (original) -> /roost (first reframe) -> /club (final, "Cock Club")
      { source: "/my-cocks", destination: "/club", permanent: true },
      { source: "/roost", destination: "/club", permanent: true },
    ];
  },
  webpack: (config) => {
    // Wagmi connectors re-export optional peers; we only use injected(). Stub optional deps so build succeeds.
    const optionalStubs = [
      "porto",
      "porto/internal",
      "@base-org/account",
      "@coinbase/wallet-sdk",
      "@gemini-wallet/core",
      "@metamask/sdk",
      "@safe-global/safe-apps-sdk",
      "@safe-global/safe-apps-provider",
      "@walletconnect/ethereum-provider",
    ];
    config.resolve.fallback = {
      ...config.resolve.fallback,
      ...Object.fromEntries(optionalStubs.map((m) => [m, false])),
    };

    return config;
  },
};

export default nextConfig;
