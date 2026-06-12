"use client";

import dynamic from "next/dynamic";
import { Navbar } from "@/components/Navbar";

const ClubContent = dynamic(() => import("./ClubContent"), {
  ssr: false,
  loading: () => (
    <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] sunburst-bg">
      <Navbar />
      <main className="max-w-6xl mx-auto px-4 py-12 flex items-center justify-center min-h-[60vh]">
        <p className="text-[10px] uppercase tracking-[0.5em] text-[var(--accent-gold)] animate-pulse">
          LOADING THE CLUB...
        </p>
      </main>
    </div>
  ),
});

export default function ClubPage() {
  return <ClubContent />;
}
