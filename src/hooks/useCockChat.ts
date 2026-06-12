"use client";

import { useCallback, useState } from "react";

export type ChatSource = "gemini" | "fallback" | "fallback:no-key" | "fallback:no-token" | "fallback:rpc-error" | "fallback:no-nft-env";

export interface CockChatMessage {
  /** "you" = visitor, "cock" = the agent */
  who: "you" | "cock";
  text: string;
  /** Present on cock replies - tells us if the LLM was used or we served a stock line. */
  source?: ChatSource;
  /** Local timestamp for ordering / display */
  ts: number;
}

interface SendResult {
  reply: string;
  source: ChatSource;
  alignment: number;
  alignmentName: string;
  tokenId: string;
}

/**
 * Client hook for the chat-with-cock Netlify function.
 * - In-memory history (no localStorage by default - keeps things ephemeral
 *   and avoids accidentally persisting toxic prompts).
 * - Single-flight: only one request at a time per hook instance.
 * - Always resolves with something - the backend always returns a reply
 *   (fallback when Gemini is unavailable), so we don't need a UI "retry" path.
 */
export function useCockChat(tokenId: bigint | number | string | undefined) {
  const [messages, setMessages] = useState<CockChatMessage[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [lastSource, setLastSource] = useState<ChatSource | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = useCallback(
    async (rawMessage: string): Promise<SendResult | null> => {
      if (tokenId === undefined || tokenId === null) return null;
      const text = (rawMessage || "").trim();
      if (!text) return null;
      if (isSending) return null;

      const youMsg: CockChatMessage = { who: "you", text, ts: Date.now() };
      setMessages((m) => [...m, youMsg]);
      setError(null);
      setIsSending(true);

      try {
        const res = await fetch("/.netlify/functions/chat-with-cock", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tokenId: String(tokenId), message: text }),
        });
        if (!res.ok) {
          // The function aims to always return 200 with a fallback - but defend
          // against deployment hiccups by surfacing a graceful error.
          const errTxt = await res.text().catch(() => "");
          throw new Error(`chat ${res.status}: ${errTxt.slice(0, 120) || res.statusText}`);
        }
        const data = (await res.json()) as SendResult;
        const reply = data?.reply || "BAWK.";
        const source = (data?.source as ChatSource) || "fallback";
        setMessages((m) => [...m, { who: "cock", text: reply, source, ts: Date.now() }]);
        setLastSource(source);
        return data;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setError(msg);
        if (typeof window !== "undefined") {
          console.warn("[CRYPTOCOCKS] chat send error:", msg);
        }
        // Don't drop the user's message - surface a soft client-side fallback
        // so the chat panel still feels alive even if the network is down.
        setMessages((m) => [
          ...m,
          { who: "cock", text: "...the agent is silent. Try again in a moment.", source: "fallback", ts: Date.now() },
        ]);
        return null;
      } finally {
        setIsSending(false);
      }
    },
    [tokenId, isSending],
  );

  const reset = useCallback(() => {
    setMessages([]);
    setLastSource(null);
    setError(null);
  }, []);

  return { messages, isSending, lastSource, error, send, reset };
}
