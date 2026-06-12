"use client";

import { useState } from "react";
import { Navbar } from "@/components/Navbar";

export default function DevPage() {
  const [logs, setLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState("");

  const run = async (action: string) => {
    setLoading(action);
    setLogs((prev) => [...prev, `> Running ${action}...`]);
    try {
      const res = await fetch("/api/dev/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (data.logs) setLogs((prev) => [...prev, ...data.logs]);
      if (data.error) setLogs((prev) => [...prev, `ERROR: ${data.error}`]);
      else setLogs((prev) => [...prev, `> ${action} DONE.`]);
    } catch (e) {
      setLogs((prev) => [...prev, `ERROR: ${e}`]);
    } finally {
      setLoading("");
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] sunburst-bg relative overflow-hidden">
      <div className="scanlines" />
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 py-12 relative z-10">
        <h1 className="header-arcade text-[var(--accent-red)] mb-8">DEV SANDBOX</h1>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-4">
            <div className="panel-bevel p-6">
              <h2 className="text-xl font-black uppercase text-[var(--accent-gold)] mb-4">Setup Actions</h2>
              <div className="space-y-3">
                <button
                  onClick={() => run("mint")}
                  disabled={!!loading}
                  className="btn-retro w-full text-[10px]"
                >
                  {loading === "mint" ? "MINTING..." : "1. MINT FIGHTERS (W2 & W3)"}
                </button>
                <button
                  onClick={() => run("create")}
                  disabled={!!loading}
                  className="btn-retro w-full text-[10px]"
                >
                  {loading === "create" ? "CREATING..." : "2. CREATE MATCH (W2)"}
                </button>
                <button
                  onClick={() => run("accept")}
                  disabled={!!loading}
                  className="btn-retro w-full text-[10px]"
                >
                  {loading === "accept" ? "ACCEPTING..." : "3. JOIN MATCH (W3)"}
                </button>
              </div>
              <p className="text-[8px] text-[var(--text-muted)] mt-4 uppercase">
                Uses burner wallets W2 & W3 (hardcoded in dev API). Ensure they have Sepolia MNT.
              </p>
            </div>
          </div>

          <div className="panel-inset p-4 font-mono text-[10px] h-[400px] overflow-y-auto bg-black border-2 border-[var(--text-muted)]">
            {logs.length === 0 ? <span className="opacity-50">Logs will appear here...</span> : logs.map((l, i) => (
              <div key={i} className="mb-1 border-b border-[#222] pb-1">{l}</div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
