"use client";

import dynamic from "next/dynamic";
import { Navbar } from "@/components/Navbar";

const MintCock = dynamic(() => import("@/components/MintCock").then((m) => ({ default: m.MintCock })), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center min-h-[40vh]">
      <p className="text-[10px] uppercase tracking-[0.5em] text-[var(--accent-gold)] animate-pulse">LOADING...</p>
    </div>
  ),
});

export default function MintPage() {
  return (
    <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] sunburst-bg relative overflow-hidden">
      <div className="scanlines" />
      <Navbar />
      <main className="max-w-xl mx-auto px-4 py-8 md:py-12 relative z-10">
        <MintCock />
      </main>
    </div>
  );
}
