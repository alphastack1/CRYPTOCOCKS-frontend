"use client";

import { useEffect, useRef, useState } from "react";
import { ALIGNMENT_COLORS, ALIGNMENT_LABELS } from "@/config/contracts";
import { AlignmentBadge } from "@/components/AlignmentBadge";
import { useAlignment } from "@/hooks/useAlignment";
import { useCockChat, type ChatSource } from "@/hooks/useCockChat";

const MAX_LEN = 280;

function sourceLabel(source: ChatSource | undefined): { label: string; tone: string } {
  if (!source) return { label: "", tone: "" };
  if (source === "gemini") return { label: "AI", tone: "text-[var(--accent-gold)]" };
  if (source === "fallback") return { label: "STOCK", tone: "text-[var(--text-muted)]" };
  if (source === "fallback:no-key") return { label: "STOCK", tone: "text-[var(--text-muted)]" };
  return { label: "STOCK", tone: "text-[var(--text-muted)]" };
}

/**
 * SNES-style chat panel for talking to an ERC-8004 agent (a CryptoCock).
 *
 * Embedded on cock detail surfaces. Hits /.netlify/functions/chat-with-cock,
 * which builds the persona prompt from the on-chain alignment + stats and
 * asks Gemini Flash to reply. When Gemini is unavailable (quota, network,
 * missing key) the function returns a canned line from the fallback library
 * - the UI stays alive either way. We surface the AI-vs-STOCK source on
 * each reply so users can see when they're getting a real model answer.
 */
export function CockChatPanel({
  tokenId,
  className = "",
}: {
  tokenId: bigint;
  className?: string;
}) {
  const { alignment } = useAlignment(tokenId);
  const palette = alignment !== null && alignment >= 0 && alignment <= 8 ? ALIGNMENT_COLORS[alignment] : { bg: "#222", fg: "#fff" };
  const alignName = alignment !== null && alignment >= 0 && alignment <= 8 ? ALIGNMENT_LABELS[alignment] : "Unknown";
  const { messages, isSending, lastSource, send } = useCockChat(tokenId);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll to bottom on new message.
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || isSending) return;
    setInput("");
    void send(text);
  };

  return (
    <div className={`panel-retro p-4 space-y-3 ${className}`}>
      <div className="flex items-center justify-between border-b-2 border-black pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[9px] font-black uppercase tracking-wider text-[var(--accent-gold)] truncate">
            CHAT - {alignName}
          </span>
          <AlignmentBadge packed={alignment} size="xs" noLabel />
        </div>
        <span className="text-[7px] text-[var(--text-muted)] font-black uppercase whitespace-nowrap">
          ERC-8004 AGENT
        </span>
      </div>

      <div
        ref={scrollRef}
        className="panel-inset min-h-[180px] max-h-[280px] overflow-y-auto p-3 space-y-2 text-[10px] leading-relaxed"
        aria-live="polite"
        aria-label={`Chat history with ${alignName} cock`}
      >
        {messages.length === 0 ? (
          <p className="text-[9px] text-[var(--text-muted)] uppercase italic">
            Say something to the agent. It will reply in-character based on its on-chain personality.
          </p>
        ) : (
          messages.map((m, i) => {
            if (m.who === "you") {
              return (
                <div key={i} className="flex justify-end">
                  <span className="inline-block max-w-[80%] px-2 py-1 border-2 border-black bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-[2px_2px_0_0_#000]">
                    {m.text}
                  </span>
                </div>
              );
            }
            const src = sourceLabel(m.source);
            return (
              <div key={i} className="flex flex-col items-start gap-0.5">
                <span
                  className="inline-block max-w-[85%] px-2 py-1 border-2 border-black shadow-[2px_2px_0_0_#000]"
                  style={{ backgroundColor: palette.bg, color: palette.fg }}
                >
                  {m.text}
                </span>
                {src.label && (
                  <span className={`text-[7px] font-black uppercase tracking-wider ${src.tone}`}>
                    {src.label === "AI" ? "↳ GEMINI" : "↳ STOCK RESPONSE"}
                  </span>
                )}
              </div>
            );
          })
        )}
        {isSending && (
          <div className="flex items-center gap-2 text-[var(--text-muted)] italic">
            <span className="animate-pulse">●●●</span>
            <span className="text-[8px] uppercase">thinking...</span>
          </div>
        )}
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
        <input
          type="text"
          value={input}
          maxLength={MAX_LEN}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask anything..."
          disabled={isSending}
          className="flex-1 min-h-[40px] px-3 py-2 text-[10px] bg-black border-2 border-black text-white focus:outline-none focus:border-[var(--accent-gold)] disabled:opacity-50"
          aria-label="Your message to the agent"
        />
        <button
          type="submit"
          disabled={isSending || !input.trim()}
          className="btn-retro min-h-[40px] px-4 text-[9px] disabled:opacity-40"
        >
          {isSending ? "SENDING..." : "SEND"}
        </button>
      </form>

      {lastSource === "fallback:no-key" && (
        <p className="text-[7px] font-black uppercase text-[var(--text-muted)] italic">
          Note: Gemini API key not set on server - using stock responses.
        </p>
      )}
    </div>
  );
}
