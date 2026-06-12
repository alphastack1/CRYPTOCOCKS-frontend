"use client";

import dynamic from "next/dynamic";
import { Navbar } from "@/components/Navbar";

const ArenaContent = dynamic(() => import("./ArenaContent"), {
  ssr: false,
  loading: () => (
    <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] sunburst-bg relative overflow-hidden">
      <div className="scanlines" />
      <Navbar />
      <main className="max-w-6xl mx-auto px-4 py-12 flex items-center justify-center min-h-[60vh]">
        <p className="text-[10px] uppercase tracking-[0.5em] text-[var(--accent-gold)] animate-pulse">
          LOADING ARENA...
        </p>
      </main>
    </div>
  ),
});

export default function ArenaPage() {
  return <ArenaContent />;
}
