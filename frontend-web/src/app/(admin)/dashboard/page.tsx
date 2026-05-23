'use client'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, fmt } from '@/lib/api'
import { Dashboard } from '@/lib/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from 'recharts'
import {
  FolderKanban, TrendingUp, AlertCircle, Banknote,
  Package, CheckCircle, Zap, Sun, Clock, MapPin, ArrowRight,
} from 'lucide-react'
import Link from 'next/link'
import { QuickServiceDialog } from '@/components/QuickServiceDialog'

interface TodayJob {
  project_id: string; project_code: string; project_name: string
  job_type: string; customer_name: string | null; address: string | null
  task_id: string; task_title: string; task_status: string
  worker_names: string[]; contract_value: number
}

function StatCard({
  title, value, sub, icon: Icon, color = 'blue',
}: {
  title: string; value: string | number; sub?: string
  icon: React.ElementType; color?: string
}) {
  const colors: Record<string, string> = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    orange: 'bg-orange-50 text-orange-600',
    red: 'bg-red-50 text-red-600',
    purple: 'bg-purple-50 text-purple-600',
  }
  return (
    <Card>
      <CardContent className="pt-4 pb-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground leading-tight">{title}</p>
            <p className="text-lg sm:text-xl font-bold mt-1 break-all leading-tight">{value}</p>
            {sub && <p className="text-xs text-muted-foreground mt-1 leading-tight">{sub}</p>}
          </div>
          <div className={`p-2 rounded-lg shrink-0 ${colors[color]}`}>
            <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default function DashboardPage() {
  const [quickOpen, setQuickOpen] = useState(false)
  const todayStr = new Date().toISOString().split('T')[0]

  const { data, isLoading } = useQuery<Dashboard>({
    queryKey: ['dashboard'],
    queryFn: () => api.get('/reports/dashboard').then(r => r.data),
    refetchInterval: 60_000,
  })

  const { data: todayJobs = [] } = useQuery<TodayJob[]>({
    queryKey: ['today-jobs', todayStr],
    queryFn: () => api.get('/projects/today').then(r => r.data),
    refetchInterval: 60_000,
  })

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}><CardContent className="pt-6 h-24 animate-pulse bg-slate-100 rounded" /></Card>
          ))}
        </div>
      </div>
    )
  }

  if (!data) return null

  const projectChartData = [
    { name: 'Đang thi công', value: data.projects.active, color: '#3b82f6' },
    { name: 'Chuẩn bị', value: data.projects.planning, color: '#f59e0b' },
    { name: 'Hoàn thành', value: data.projects.done, color: '#10b981' },
    { name: 'Huỷ', value: data.projects.cancelled, color: '#ef4444' },
  ]

  const financeChartData = [
    { name: 'Nhân công', value: data.financials.total_labor_cost / 1_000_000 },
    { name: 'Vật tư', value: data.financials.total_material_cost / 1_000_000 },
    { name: 'Đã thu', value: data.financials.total_paid / 1_000_000 },
    { name: 'Chưa thu', value: data.financials.remaining_unpaid / 1_000_000 },
  ]

  const totalPending =
    data.pending_approvals.stock_movements + data.pending_approvals.extra_costs

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        {totalPending > 0 && (
          <Badge variant="destructive" className="gap-1">
            <AlertCircle className="h-3 w-3" />
            {totalPending} phiếu chờ duyệt
          </Badge>
        )}
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Công trình đang thi công"
          value={data.projects.active}
          sub={`Tổng ${data.projects.total} công trình`}
          icon={FolderKanban}
          color="blue"
        />
        <StatCard
          title="Đã xuất hóa đơn"
          value={fmt(data.financials.total_invoiced)}
          sub={`Đã thu: ${fmt(data.financials.total_paid)}`}
          icon={Banknote}
          color="green"
        />
        <StatCard
          title="Chi phí vật tư"
          value={fmt(data.financials.total_material_cost)}
          icon={Package}
          color="orange"
        />
        <StatCard
          title="Phiếu chờ duyệt"
          value={totalPending}
          sub={`Kho: ${data.pending_approvals.stock_movements} · Chi phí: ${data.pending_approvals.extra_costs}`}
          icon={AlertCircle}
          color={totalPending > 0 ? 'red' : 'green'}
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <FolderKanban className="h-4 w-4" /> Trạng thái công trình
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={projectChartData} barSize={32}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} width={24} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => [`${v} công trình`]} />
                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                  {projectChartData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="h-4 w-4" /> Tài chính tổng hợp (triệu đồng)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={financeChartData} barSize={32}>
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis width={30} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => [`${Number(v).toFixed(1)} triệu`]} />
                <Bar dataKey="value" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Hôm nay */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <Sun className="h-4 w-4 text-yellow-500" /> Hôm nay
              {todayJobs.length > 0 && (
                <span className="text-xs font-normal text-muted-foreground">
                  ({todayJobs.filter(j => j.task_status === 'done').length}/{todayJobs.length} xong)
                </span>
              )}
            </CardTitle>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => setQuickOpen(true)}>
                <Zap className="mr-1.5 h-3.5 w-3.5" />Tạo nhanh
              </Button>
              <Link href="/today">
                <Button size="sm" variant="outline">
                  Xem hết <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-2 pt-0">
          {todayJobs.length === 0 ? (
            <div className="text-center py-6 space-y-2">
              <p className="text-sm text-muted-foreground">Chưa có công việc nào hôm nay</p>
              <Button variant="outline" size="sm" onClick={() => setQuickOpen(true)}>
                <Zap className="mr-1.5 h-3.5 w-3.5 text-yellow-500" />Tạo nhanh dịch vụ
              </Button>
            </div>
          ) : (
            todayJobs.slice(0, 5).map(job => (
              <div key={job.task_id}
                className={`flex items-start gap-3 p-3 rounded-lg border transition-colors ${
                  job.task_status === 'done'
                    ? 'bg-green-50 border-green-200'
                    : job.task_status === 'in_progress'
                    ? 'bg-blue-50 border-blue-200'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="shrink-0 mt-0.5">
                  {job.task_status === 'done'
                    ? <CheckCircle className="h-4 w-4 text-green-500" />
                    : job.task_status === 'in_progress'
                    ? <Clock className="h-4 w-4 text-blue-500" />
                    : <AlertCircle className="h-4 w-4 text-yellow-500" />
                  }
                </div>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-medium ${job.task_status === 'done' ? 'line-through text-muted-foreground' : ''}`}>
                    {job.task_title}
                  </p>
                  <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                    {job.customer_name && (
                      <span className="text-xs text-muted-foreground">{job.customer_name}</span>
                    )}
                    {job.address && (
                      <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                        <MapPin className="h-3 w-3" />{job.address}
                      </span>
                    )}
                    {job.worker_names.length > 0 && (
                      <span className="text-xs text-muted-foreground">
                        {job.worker_names.map(n => n.split(' ').pop()).join(', ')}
                      </span>
                    )}
                  </div>
                </div>
                {job.contract_value > 0 && (
                  <span className="text-xs font-semibold text-muted-foreground shrink-0">
                    {fmt(job.contract_value)}
                  </span>
                )}
              </div>
            ))
          )}
          {todayJobs.length > 5 && (
            <Link href="/today" className="block text-center text-xs text-blue-600 hover:underline pt-1">
              Xem thêm {todayJobs.length - 5} việc khác →
            </Link>
          )}
        </CardContent>
      </Card>

      {/* Quick actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Cần xử lý</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {data.pending_approvals.stock_movements > 0 && (
            <div className="flex items-center justify-between p-3 bg-orange-50 rounded-lg">
              <div className="flex items-center gap-2 text-orange-700">
                <Package className="h-4 w-4" />
                <span className="text-sm font-medium">
                  {data.pending_approvals.stock_movements} phiếu xuất/nhập kho chờ duyệt
                </span>
              </div>
              <Link href="/costs" className="text-xs text-orange-600 underline">Xem ngay →</Link>
            </div>
          )}
          {data.pending_approvals.extra_costs > 0 && (
            <div className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
              <div className="flex items-center gap-2 text-red-700">
                <AlertCircle className="h-4 w-4" />
                <span className="text-sm font-medium">
                  {data.pending_approvals.extra_costs} chi phí phát sinh chờ duyệt
                </span>
              </div>
              <Link href="/costs" className="text-xs text-red-600 underline">Xem ngay →</Link>
            </div>
          )}
          {totalPending === 0 && (
            <div className="flex items-center gap-2 text-green-600 p-3 bg-green-50 rounded-lg">
              <CheckCircle className="h-4 w-4" />
              <span className="text-sm font-medium">Không có phiếu nào chờ duyệt</span>
            </div>
          )}
        </CardContent>
      </Card>

      <QuickServiceDialog open={quickOpen} onClose={() => setQuickOpen(false)} />
    </div>
  )
}
