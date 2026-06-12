import { Navbar } from "@/components/Navbar";
import { type Metadata } from "next";
import dynamic from "next/dynamic";

const BattleDetailContent = dynamic(() => import("./BattleDetailContent").then((m) => ({ default: m.BattleDetailContent })), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center min-h-[40vh]">
      <p className="text-[10px] uppercase tracking-[0.5em] text-[var(--accent-gold)] animate-pulse">LOADING BATTLE...</p>
    </div>
  ),
});

export function generateMetadata({ params }: { params: { id: string } }): Metadata {
  const id = params.id;
  // v=3 cache-bust forces X/FB/etc to refetch after visual redesigns.
  const ogUrl = `/api/og?challengeId=${encodeURIComponent(id)}&v=3`;
  return {
    title: `Battle #${id} - CryptoCocks`,
    description: `CryptoCocks Battle #${id}. Watch the fight or join the betting pool.`,
    openGraph: {
      title: `Battle #${id} - CryptoCocks`,
      description: `CryptoCocks Battle #${id}. Watch the fight or join the betting pool.`,
      images: [{ url: ogUrl, width: 1200, height: 630, alt: `Battle #${id}` }],
    },
    twitter: {
      card: "summary_large_image",
      title: `Battle #${id} - CryptoCocks`,
      description: `CryptoCocks Battle #${id}. Watch the fight or join the betting pool.`,
      images: [ogUrl],
    },
  };
}

export default function BattleDetailPage({ params, searchParams }: { params: { id: string }; searchParams: { ref?: string } }) {
  const referrer = searchParams.ref || undefined;
  return (
    <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] sunburst-bg relative overflow-hidden">
      <div className="scanlines" />
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 py-8 sm:py-12 relative z-10">
        <BattleDetailContent challengeId={Number(params.id)} referrer={referrer} />
      </main>
    </div>
  );
}
