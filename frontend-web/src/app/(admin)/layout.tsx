'use client'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Sidebar } from '@/components/layout/Sidebar'
import { useUser } from '@/lib/user-context'
import { api } from '@/lib/api'
import { Dashboard } from '@/lib/types'
import { Menu, Building2, Bell } from 'lucide-react'
import Link from 'next/link'

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { user } = useUser()

  const { data: dashboard } = useQuery<Dashboard>({
    queryKey:  ['dashboard'],
    queryFn:   () => api.get('/reports/dashboard').then(r => r.data),
    refetchInterval: 30_000,
    enabled: !!user,
  })

  const totalPending =
    (dashboard?.pending_approvals.stock_movements ?? 0) +
    (dashboard?.pending_approvals.extra_costs ?? 0) +
    (dashboard?.pending_approvals.tasks ?? 0)

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Overlay tối khi sidebar mở trên mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 lg:ml-64">

        {/* ── Mobile topbar ── */}
        <header className="lg:hidden sticky top-0 z-20 bg-white border-b border-slate-200 shadow-sm">
          <div className="flex items-center gap-3 px-4 py-3">
            {/* Hamburger */}
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Logo */}
            <div className="flex items-center gap-2 flex-1">
              <div className="bg-blue-600 p-1.5 rounded-lg">
                <Building2 className="h-4 w-4 text-white" />
              </div>
              <span className="font-bold text-slate-800 text-sm">BuildManager</span>
            </div>

            {/* Chuông thông báo mobile */}
            <Link href="/costs" className="relative p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors">
              <Bell className="h-5 w-5" />
              {totalPending > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                  {totalPending > 9 ? '9+' : totalPending}
                </span>
              )}
            </Link>

            {/* Avatar tài khoản mobile */}
            {user && (
              <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center shrink-0">
                <span className="text-xs font-bold text-white">
                  {user.full_name.charAt(0).toUpperCase()}
                </span>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 overflow-auto min-h-0">
          {children}
        </main>
      </div>
    </div>
  )
}
