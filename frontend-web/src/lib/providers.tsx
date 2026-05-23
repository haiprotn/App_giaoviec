'use client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { UserProvider } from './user-context'

export const STALE = {
  static: 5 * 60_000,   // workers, materials, customers, categories — ít thay đổi
  medium: 2 * 60_000,   // projects, tasks, schedule
  live:   30_000,        // dashboard, today-jobs — cần fresh
} as const

function makeQueryClient() {
  const qc = new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        staleTime: STALE.medium,
        refetchOnWindowFocus: false,   // tắt refetch khi alt-tab về
        refetchOnReconnect: true,
      },
    },
  })

  // Data tĩnh — ít thay đổi → cache 5 phút
  const staticKeys = ['workers', 'customers', 'materials', 'project-categories', 'users']
  staticKeys.forEach(key => {
    qc.setQueryDefaults([key], { staleTime: STALE.static })
  })

  // Data live — quan trọng, luôn fresh
  qc.setQueryDefaults(['dashboard'],   { staleTime: STALE.live })
  qc.setQueryDefaults(['today-jobs'],  { staleTime: STALE.live })
  qc.setQueryDefaults(['schedule'],    { staleTime: 60_000 })

  return qc
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [qc] = useState(makeQueryClient)
  return (
    <QueryClientProvider client={qc}>
      <UserProvider>{children}</UserProvider>
    </QueryClientProvider>
  )
}
