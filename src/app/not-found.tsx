import Link from "next/link";
import { Navbar } from "@/components/Navbar";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[var(--bg-dark)] text-[var(--text-primary)] sunburst-bg relative overflow-hidden">
      <div className="scanlines" />
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 py-10 sm:py-16 relative z-10 text-center">
        <div className="panel-bevel p-6 sm:p-8">
          <img src="/img/404-rooster.png" alt="" className="w-32 h-32 sm:w-40 sm:h-40 mx-auto mb-4 image-pixelated" />
          <p className="text-[10px] uppercase tracking-[0.5em] text-[var(--accent-red)] mb-3">ERROR</p>
          <h1 className="header-arcade italic text-[var(--accent-gold)] mb-3">PAGE NOT FOUND</h1>
          <p className="text-[10px] uppercase text-[var(--text-muted)] mb-6">The arena can&apos;t find this screen.</p>
          <Link href="/" className="btn-retro btn-retro-gold text-[10px] px-6 py-3">
            BACK TO HOME
          </Link>
        </div>
      </main>
    </div>
  );
}
