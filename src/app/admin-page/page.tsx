"use client";

import { useState } from "react";
import { Navbar } from "@/components/Navbar";

export default function AdminPage() {
  const [code, setCode] = useState("");
  const [unlocked, setUnlocked] = useState(false);

  const unlock = () => {
    if (code.trim() === "3123") setUnlocked(true);
  };

  const setDemo = (enabled: boolean) => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem("demoMode", enabled ? "1" : "0");
  };

  return (
    <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] sunburst-bg relative overflow-hidden">
      <div className="scanlines" />
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 py-10 sm:py-14 relative z-10">
        <div className="panel-bevel p-6 sm:p-8">
          <h1 className="header-arcade italic text-[var(--accent-gold)] mb-4">ADMIN PAGE</h1>
          {!unlocked ? (
            <div className="space-y-4">
              <p className="text-[9px] uppercase text-[var(--text-muted)]">Enter pass code to continue.</p>
              <input
                type="password"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Pass code"
                className="w-full bg-[#000] border-4 border-black p-3 text-[10px] font-black outline-none"
              />
              <button className="btn-retro btn-retro-gold text-[10px] px-4 py-2" type="button" onClick={unlock}>
                UNLOCK
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="panel-inset p-4">
                <p className="text-[9px] uppercase text-[var(--text-secondary)] mb-2">Demo Mode</p>
                <p className="text-[8px] uppercase text-[var(--text-muted)] mb-3">
                  Shows sample battles in Arena and disables real transactions.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button className="btn-retro min-h-[36px] px-3 py-2 text-[9px]" type="button" onClick={() => setDemo(true)}>
                    ENABLE DEMO
                  </button>
                  <button className="btn-retro btn-retro-gold min-h-[36px] px-3 py-2 text-[9px]" type="button" onClick={() => setDemo(false)}>
                    DISABLE DEMO
                  </button>
                </div>
              </div>

              <div className="panel-inset p-4">
                <p className="text-[9px] uppercase text-[var(--text-secondary)] mb-2">Note</p>
                <p className="text-[8px] uppercase text-[var(--text-muted)]">
                  Demo Mode is for UX review only. It does not simulate wallet signatures.
                </p>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
