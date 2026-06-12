"use client";

import { useCockImage } from "@/hooks/useCockImage";

interface CockImageProps {
  tokenId: bigint | number;
  alt?: string;
  className?: string;
  /** If true, use square aspect and smaller size (for battle cards). */
  compact?: boolean;
}

export function CockImage({ tokenId, alt, className = "", compact }: CockImageProps) {
  const { imageUrl, isLoading } = useCockImage(tokenId);

  const base = compact
    ? "aspect-square w-16 h-16 sm:w-20 sm:h-20 border-2 border-black flex-shrink-0"
    : "aspect-square w-full border-4 border-black";
  return (
    <div className={`${base} bg-black flex items-center justify-center overflow-hidden relative ${className}`}>
      {isLoading ? (
        <span className="text-[10px] text-[var(--text-muted)] animate-pulse">&hellip;</span>
      ) : imageUrl ? (
        <img src={imageUrl} alt={alt ?? `Cock #${tokenId}`} className="w-full h-full object-contain image-pixelated" />
      ) : (
        /* Burned / missing token - show dead cock icon */
        <img
          src="/img/dead-cock.png"
          alt={alt ?? `Cock #${tokenId} (burned)`}
          className="w-full h-full object-contain image-pixelated"
        />
      )}
    </div>
  );
}
