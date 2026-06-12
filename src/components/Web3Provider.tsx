'use client'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WagmiProvider } from 'wagmi'
import { config } from '@/config/wagmi'
import { ReactNode, useEffect, useState } from 'react'
import { hydrateQueryClient, attachQueryPersistence } from '@/lib/queryPersistence'

export function Web3Provider({ children }: { children: ReactNode }) {
  // Lazy init so SSR doesn't try to touch localStorage. We hydrate from
  // localStorage right after the client mounts so first paint is instant
  // with last-known-good data; React Query then refetches in the background.
  const [queryClient] = useState(() => {
    const qc = new QueryClient({
      defaultOptions: {
        queries: {
          // 5 minutes — most on-chain reads we cache (cock list, vitals,
          // alignment) change slowly. The window-focus refetch (default
          // true) catches the user coming back to the tab.
          staleTime: 5 * 60 * 1000,
          // Keep in memory for a day so navigating between scenes doesn't
          // re-fetch needlessly even after staleTime elapses.
          gcTime: 24 * 60 * 60 * 1000,
        },
      },
    })
    return qc
  })

  // One-time hydrate + subscribe-to-persist. Runs only on the client.
  useEffect(() => {
    hydrateQueryClient(queryClient)
    const unsub = attachQueryPersistence(queryClient)
    return unsub
  }, [queryClient])

  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        {children}
      </QueryClientProvider>
    </WagmiProvider>
  )
}
