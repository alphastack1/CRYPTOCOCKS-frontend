import { Navbar } from "@/components/Navbar";

export default function MyCocksLoading() {
  return (
    <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] sunburst-bg">
      <Navbar />
      <main className="max-w-6xl mx-auto px-4 py-12 flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <img src="/img/loading-egg.gif" alt="" className="w-16 h-16 image-pixelated" />
        <p className="text-[10px] uppercase tracking-[0.5em] text-[var(--accent-gold)] animate-pulse">
          LOADING COLLECTION...
        </p>
      </main>
    </div>
  );
}
