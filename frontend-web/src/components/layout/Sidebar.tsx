'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { clearTokens } from '@/lib/auth'
import { useUser } from '@/lib/user-context'
import { api } from '@/lib/api'
import { Dashboard } from '@/lib/types'
import {
  Building2, LayoutDashboard, FolderKanban, Users, Package,
  Boxes, FileText, BarChart3, LogOut, HardHat, CalendarDays,
  ClipboardList, UserCheck, Bell, X, ChevronRight, UserRound, Tags, Zap, Sun,
} from 'lucide-react'
import { QuickServiceDialog } from '@/components/QuickServiceDialog'

// ─── Role helpers ─────────────────────────────────────────────────────────────

const ROLE_LABEL: Record<string, string> = {
  admin:   'Quản trị viên',
  manager: 'Quản lý',
  staff:   'Nhân viên',
}

const ROLE_COLOR: Record<string, string> = {
  admin:   'bg-red-500/20 text-red-300',
  manager: 'bg-blue-500/20 text-blue-300',
  staff:   'bg-slate-500/20 text-slate-300',
}

// ─── Nav items ────────────────────────────────────────────────────────────────

type NavItem = {
  href: string
  label: string
  icon: React.ElementType
  roles?: string[]   // undefined = tất cả roles
  notifKey?: 'stock_movements' | 'extra_costs' | 'tasks'
}

const NAV: NavItem[] = [
  { href: '/dashboard',           label: 'Dashboard',         icon: LayoutDashboard },
  { href: '/today',               label: 'Hôm nay',           icon: Sun },
  { href: '/schedule',            label: 'Lịch phân công',    icon: CalendarDays },
  { href: '/attendance/bulk',     label: 'Chấm công',         icon: UserCheck },
  { href: '/projects',            label: 'Công trình & DV',   icon: FolderKanban },
  { href: '/tasks',               label: 'Công việc',          icon: ClipboardList,  notifKey: 'tasks' },
  { href: '/workers',             label: 'Nhân viên',          icon: HardHat },
  { href: '/customers',           label: 'Khách hàng',         icon: UserRound },
  { href: '/materials',           label: 'Vật tư / Kho',      icon: Boxes },
  { href: '/costs',               label: 'Chi phí & Lương',    icon: Package,        notifKey: 'stock_movements' },
  { href: '/invoices',            label: 'Hóa đơn',            icon: FileText,       roles: ['admin', 'manager'] },
  { href: '/reports',             label: 'Báo cáo',            icon: BarChart3,      roles: ['admin', 'manager'] },
  { href: '/project-categories',  label: 'Loại công trình',    icon: Tags,           roles: ['admin', 'manager'] },
  { href: '/users',               label: 'Tài khoản',          icon: Users,          roles: ['admin'] },
]

// ─── Notification dropdown ────────────────────────────────────────────────────

function NotifDropdown({
  data, onClose,
}: {
  data: Dashboard | undefined
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [onClose])

  const items = [
    {
      count: data?.pending_approvals.stock_movements ?? 0,
      label: 'Phiếu kho chờ duyệt',
      href: '/costs',
      color: 'text-orange-600 bg-orange-50',
    },
    {
      count: data?.pending_approvals.extra_costs ?? 0,
      label: 'Chi phí phát sinh chờ duyệt',
      href: '/costs',
      color: 'text-red-600 bg-red-50',
    },
    {
      count: data?.pending_approvals.tasks ?? 0,
      label: 'Công việc chưa làm',
      href: '/tasks',
      color: 'text-blue-600 bg-blue-50',
    },
  ].filter(i => i.count > 0)

  return (
    <div
      ref={ref}
      className="absolute left-full top-0 ml-2 w-72 bg-white rounded-xl shadow-2xl border z-50 overflow-hidden"
    >
      <div className="px-4 py-3 border-b bg-slate-50 flex items-center justify-between">
        <p className="text-sm font-semibold text-slate-700">Thông báo</p>
        <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
          <X className="h-4 w-4" />
        </button>
      </div>

      {items.length === 0 ? (
        <div className="px-4 py-6 text-center text-sm text-slate-400">
          Không có thông báo mới
        </div>
      ) : (
        <div className="divide-y max-h-80 overflow-y-auto">
          {items.map((item, i) => (
            <Link
              key={i}
              href={item.href}
              onClick={onClose}
              className="flex items-center justify-between px-4 py-3 hover:bg-slate-50 transition-colors"
            >
              <div>
                <p className="text-sm font-medium text-slate-700">{item.label}</p>
                <span className={`inline-block mt-1 text-xs font-semibold px-2 py-0.5 rounded-full ${item.color}`}>
                  {item.count} mục
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
            </Link>
          ))}
        </div>
      )}

      <div className="px-4 py-2 border-t bg-slate-50 text-center">
        <Link href="/schedule" onClick={onClose} className="text-xs text-blue-600 hover:underline">
          Xem lịch phân công tuần này →
        </Link>
      </div>
    </div>
  )
}

// ─── Sidebar content ──────────────────────────────────────────────────────────

interface SidebarProps {
  open: boolean
  onClose: () => void
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const pathname  = usePathname()
  const router    = useRouter()
  const { user }  = useUser()
  const [notifOpen, setNotifOpen] = useState(false)

  const role = user?.role ?? 'staff'
  const [quickOpen, setQuickOpen] = useState(false)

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

  const visibleNav = NAV.filter(item =>
    !item.roles || item.roles.includes(role)
  )

  function getBadge(item: NavItem) {
    if (!dashboard) return 0
    if (item.notifKey === 'stock_movements')
      return dashboard.pending_approvals.stock_movements + dashboard.pending_approvals.extra_costs
    if (item.notifKey === 'tasks') return dashboard.pending_approvals.tasks
    return 0
  }

  function logout() {
    clearTokens()
    document.cookie = 'access_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT'
    router.push('/login')
  }

  return (
    <>
    <aside
      className={cn(
        'fixed left-0 top-0 h-full w-64 bg-slate-900 text-white flex flex-col z-40 transition-transform duration-300',
        // Mobile: ẩn khi closed, hiện khi open
        open ? 'translate-x-0' : '-translate-x-full',
        // Desktop: luôn hiện
        'lg:translate-x-0',
      )}
    >
      {/* Header logo + nút đóng (mobile) */}
      <div className="flex items-center gap-3 p-4 border-b border-slate-700">
        <div className="bg-blue-500 p-2 rounded-lg shrink-0">
          <Building2 className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm">BuildManager</p>
          <p className="text-xs text-slate-400 truncate">Quản lý công trình</p>
        </div>
        {/* Nút đóng sidebar trên mobile */}
        <button
          onClick={onClose}
          className="lg:hidden text-slate-400 hover:text-white p-1"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Thông tin tài khoản đăng nhập */}
      {user && (
        <div className="mx-3 mt-3 p-3 bg-slate-800 rounded-xl border border-slate-700">
          <div className="flex items-center gap-3">
            {/* Avatar chữ cái đầu */}
            <div className="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center shrink-0">
              <span className="text-sm font-bold text-white">
                {user.full_name.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white truncate">{user.full_name}</p>
              <p className="text-xs text-slate-400 truncate">{user.phone}</p>
            </div>
          </div>
          <div className="mt-2">
            <span className={cn('inline-block text-xs font-medium px-2 py-0.5 rounded-full', ROLE_COLOR[role])}>
              {ROLE_LABEL[role] ?? role}
            </span>
          </div>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
        {visibleNav.map((item) => {
          const Icon  = item.icon
          const badge = getBadge(item)
          const active = pathname === item.href || pathname.startsWith(item.href + '/')

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                active
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="flex-1">{item.label}</span>
              {badge > 0 && (
                <span className={cn(
                  'text-xs font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center',
                  active ? 'bg-blue-500 text-white' : 'bg-red-500 text-white'
                )}>
                  {badge}
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      {/* Footer: tạo nhanh + chuông + đăng xuất */}
      <div className="p-3 border-t border-slate-700 space-y-1">
        {/* Nút tạo nhanh */}
        <button
          onClick={() => { setQuickOpen(true); onClose() }}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold bg-yellow-500/20 text-yellow-300 hover:bg-yellow-500/30 transition-colors w-full"
        >
          <Zap className="h-4 w-4 shrink-0" />
          Tạo nhanh dịch vụ
        </button>

        {/* Chuông thông báo */}
        <div className="relative">
          <button
            onClick={() => setNotifOpen(v => !v)}
            className={cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors w-full',
              notifOpen
                ? 'bg-slate-700 text-white'
                : 'text-slate-400 hover:bg-slate-800 hover:text-white'
            )}
          >
            <Bell className="h-4 w-4 shrink-0" />
            <span className="flex-1 text-left">Thông báo</span>
            {totalPending > 0 && (
              <span className="text-xs font-bold bg-red-500 text-white px-1.5 py-0.5 rounded-full min-w-[20px] text-center">
                {totalPending}
              </span>
            )}
          </button>
          {notifOpen && (
            <NotifDropdown data={dashboard} onClose={() => setNotifOpen(false)} />
          )}
        </div>

        {/* Đăng xuất */}
        <button
          onClick={logout}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-400 hover:bg-slate-800 hover:text-white transition-colors w-full"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          Đăng xuất
        </button>
      </div>
    </aside>

    <QuickServiceDialog open={quickOpen} onClose={() => setQuickOpen(false)} />
  </>
  )
}
