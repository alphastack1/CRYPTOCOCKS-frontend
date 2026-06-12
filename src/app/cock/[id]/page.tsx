"use client";

import dynamic from "next/dynamic";
import { Navbar } from "@/components/Navbar";

const CockHubContent = dynamic(() => import("./CockHubContent"), {
  ssr: false,
  loading: () => (
    <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] sunburst-bg">
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 py-12 flex items-center justify-center min-h-[60vh]">
        <p className="text-[10px] uppercase tracking-[0.5em] text-[var(--accent-gold)] animate-pulse">
          WAKING THE COCK...
        </p>
      </main>
    </div>
  ),
});

export default function CockHubPage() {
  return <CockHubContent />;
}
