"use client";

import { useQuery } from "@tanstack/react-query";

/** Hardcoded fallback - used while the API hasn't responded yet. */
const FALLBACK_PATHS = Array.from({ length: 13 }, (_, i) => `/example-cocks/${i + 1}.svg`);

/**
 * Dynamically fetches the list of example-cock SVGs from the API.
 * Adding a new SVG to public/example-cocks/ will automatically include it
 * in the hero cycling fighters and CockImage fallbacks - no code changes needed.
 */
export function useExampleCocks() {
  const { data } = useQuery({
    queryKey: ["exampleCocks"],
    queryFn: async () => {
      const res = await fetch("/api/example-cocks");
      if (!res.ok) return { files: FALLBACK_PATHS, count: FALLBACK_PATHS.length };
      return res.json() as Promise<{ files: string[]; count: number }>;
    },
    staleTime: 5 * 60 * 1000, // 5 minutes - low traffic, fine to cache
    retry: 1,
  });

  return {
    paths: data?.files ?? FALLBACK_PATHS,
    count: data?.count ?? FALLBACK_PATHS.length,
  };
}
