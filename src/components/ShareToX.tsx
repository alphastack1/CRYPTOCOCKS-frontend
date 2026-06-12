"use client";

interface ShareToXProps {
  /** Pre-filled tweet text (URL can be appended by the link) */
  text?: string;
  /** Optional URL to share (defaults to current page if in browser) */
  url?: string;
  /** Optional referrer wallet address to append as ?ref= to the URL */
  referrerAddress?: string;
  /** Button/link label */
  children?: React.ReactNode;
  className?: string;
}

// Always include a URL so X auto-fetches the OG share card. Pool of default
// tweet texts -- a random one is chosen per share so the feed doesn't feel
// like a bot. All are short, on-brand, and don't overlap the URL preview.
const DEFAULT_TWEETS = [
  "i'm raising fighting cocks on chain. they win me MNT or they die forever.",
  "on-chain rooster gladiator school. hatch, train, fight, burn.",
  "i hatched a cock. it's going to make me rich or it's going to burn trying.",
  "betting on a pixel rooster with a personality. what a time to be alive.",
  "permadeath on chain. winner takes the pot. nothing to do with chickens.",
  "training my cock. for the arena. you know how it is.",
  "pixel rooster fight club. real MNT on the line. the loser is gone forever.",
];

const DEFAULT_URL = "https://cryptococks.fun";

function pickDefaultText(): string {
  return DEFAULT_TWEETS[Math.floor(Math.random() * DEFAULT_TWEETS.length)];
}

/** Share link that opens X (Twitter) intent. SNES-style: small, not over the top. */
export function ShareToX({ text, url, referrerAddress, children, className = "" }: ShareToXProps) {
  // Default to a random pool tweet if no override.
  const tweetText = text ?? pickDefaultText();
  // Always pass a URL so X generates the OG share card. Caller can override
  // (e.g. battle-specific share). Otherwise use the brand URL.
  const baseUrl = url ?? DEFAULT_URL;
  const finalUrl = referrerAddress
    ? `${baseUrl}${baseUrl.includes("?") ? "&" : "?"}ref=${referrerAddress}`
    : baseUrl;
  const encodedText = encodeURIComponent(tweetText);
  const href = `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodeURIComponent(finalUrl)}`;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)] hover:text-[var(--accent-gold)] transition-colors ${className}`}
    >
      {children ?? "Share to X"}
    </a>
  );
}
