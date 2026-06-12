"use client";

import Link from "next/link";

interface NextStepBannerProps {
  step: string;
  label: string;
  detail: string;
  href?: string;
  onClick?: () => void;
  accent?: "gold" | "red" | "blue";
}

/**
 * Contextual "next step" banner that guides users through the game flow.
 * Used across pages to create a breadcrumb-like journey.
 */
export function NextStepBanner({ step, label, detail, href, onClick, accent = "gold" }: NextStepBannerProps) {
  const accentVar = accent === "red" ? "var(--accent-red)" : accent === "blue" ? "var(--accent-blue)" : "var(--accent-gold)";

  const inner = (
    <div className="panel-inset p-3 sm:p-4 flex items-center justify-between gap-3 cursor-pointer hover:opacity-90 transition-opacity">
      <div className="flex items-center gap-3 min-w-0">
        <span
          className="shrink-0 w-8 h-8 flex items-center justify-center border-2 border-black font-black text-[10px]"
          style={{ backgroundColor: accentVar, color: accent === "gold" ? "#000" : "#fff" }}
        >
          {step}
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase text-white truncate">{label}</p>
          <p className="text-[8px] uppercase text-[var(--text-muted)] truncate">{detail}</p>
        </div>
      </div>
      <span className="next-step-arrow text-lg font-black shrink-0" style={{ color: accentVar }}>→</span>
    </div>
  );

  if (href) {
    return <Link href={href}>{inner}</Link>;
  }

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="w-full text-left">
        {inner}
      </button>
    );
  }

  return inner;
}
