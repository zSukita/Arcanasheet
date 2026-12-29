// ============================================
// Shared react-query client
//
// Defaults tuned for a VTT: no surprise refetches mid-session
// (window focus off), warm 2-minute cache for snappy tab switches,
// and refetch on network reconnect alongside the socket resync.
// ============================================

import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 120_000,
      gcTime: 10 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
  },
});
