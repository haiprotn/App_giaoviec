'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api, fmt } from '@/lib/api'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { QuickServiceDialog } from '@/components/QuickServiceDialog'
import {
  Zap, MapPin, User, Building2, Wrench,
  CheckCircle2, Clock, Circle, RefreshCw,
} from 'lucide-react'

interface TodayJob {
  project_id: string; project_code: string; project_name: string
  job_type: string; service_category: string | null
  customer_name: string | null; address: string | null
  task_id: string; task_title: string; task_status: string
  worker_names: string[]; contract_value: number
}

const STATUS_CFG: Record<string, { label: string; icon: React.ElementType; color: string; bg: string }> = {
  pending:     { label: 'Chờ làm',    icon: Circle,        color: 'text-yellow-600', bg: 'bg-yellow-50 border-yellow-200' },
  in_progress: { label: 'Đang làm',   icon: Clock,         color: 'text-blue-600',   bg: 'bg-blue-50 border-blue-200' },
  done:        { label: 'Hoàn thành', icon: CheckCircle2,  color: 'text-green-600',  bg: 'bg-green-50 border-green-200' },
}

export default function TodayPage() {
  const qc = useQueryClient()
  const [quickOpen, setQuickOpen] = useState(false)
  const [dateStr, setDateStr]     = useState(new Date().toISOString().split('T')[0])
  const [search, setSearch]       = useState('')

  const { data: jobs = [], isLoading, refetch } = useQuery<TodayJob[]>({
    queryKey: ['today-jobs', dateStr],
    queryFn:  () => api.get('/projects/today', { params: { work_date: dateStr } }).then(r => r.data),
    refetchInterval: 60_000,
  })

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/tasks/${id}/status?new_status=${status}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['today-jobs', dateStr] }),
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { detail?: string } } }
      alert(e.response?.data?.detail ?? 'Cập nhật thất bại')
    },
  })

  const filtered = jobs.filter(j =>
    j.task_title.toLowerCase().includes(search.toLowerCase()) ||
    (j.customer_name ?? '').toLowerCase().includes(search.toLowerCase()) ||
    (j.address ?? '').toLowerCase().includes(search.toLowerCase()) ||
    j.worker_names.some(w => w.toLowerCase().includes(search.toLowerCase()))
  )

  const done  = filtered.filter(j => j.task_status === 'done').length
  const total = filtered.length

  const isToday = dateStr === new Date().toISOString().split('T')[0]

  return (
    <div className="space-y-4">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1">
          <h1 className="text-2xl font-bold">
            {isToday ? 'Hôm nay' : dateStr}
          </h1>
          {!isLoading && (
            <p className="text-sm text-muted-foreground mt-0.5">
              {total === 0
                ? 'Không có công việc nào'
                : `${done}/${total} hoàn thành · ${fmt(filtered.reduce((s, j) => s + j.contract_value, 0))} doanh thu`
              }
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Input type="date" value={dateStr} onChange={e => setDateStr(e.target.value)}
            className="w-auto" />
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button onClick={() => setQuickOpen(true)}>
            <Zap className="mr-2 h-4 w-4" />Tạo nhanh
          </Button>
        </div>
      </div>

      {/* ── Progress bar ── */}
      {total > 0 && (
        <div className="w-full bg-slate-100 rounded-full h-2">
          <div
            className="bg-green-500 h-2 rounded-full transition-all"
            style={{ width: `${(done / total) * 100}%` }}
          />
        </div>
      )}

      {/* ── Search ── */}
      <Input placeholder="Tìm theo tên việc, khách hàng, địa chỉ, nhân viên..."
        value={search} onChange={e => setSearch(e.target.value)} />

      {/* ── Jobs ── */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-40 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center space-y-4">
            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto">
              <Zap className="h-8 w-8 text-slate-300" />
            </div>
            <div>
              <p className="font-semibold text-slate-600">
                {search ? 'Không tìm thấy kết quả' : 'Chưa có công việc nào'}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                {!search && 'Bấm "Tạo nhanh" để thêm công việc cho ngày này'}
              </p>
            </div>
            {!search && (
              <Button onClick={() => setQuickOpen(true)}>
                <Zap className="mr-2 h-4 w-4" />Tạo nhanh
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(job => {
            const cfg = STATUS_CFG[job.task_status] ?? STATUS_CFG.pending
            const Icon = cfg.icon

            return (
              <div key={job.task_id}
                className={`rounded-xl border-2 p-4 flex flex-col gap-3 transition-all ${cfg.bg}`}
              >
                {/* Top row: code + status */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {job.job_type === 'service'
                      ? <Wrench className="h-4 w-4 text-orange-500 shrink-0" />
                      : <Building2 className="h-4 w-4 text-blue-500 shrink-0" />
                    }
                    <span className="font-mono text-xs text-muted-foreground">{job.project_code}</span>
                  </div>
                  <span className={`flex items-center gap-1 text-xs font-semibold ${cfg.color}`}>
                    <Icon className="h-3.5 w-3.5" />{cfg.label}
                  </span>
                </div>

                {/* Title */}
                <div>
                  <p className="font-bold text-sm leading-tight">{job.task_title}</p>
                  {job.customer_name && (
                    <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                      <User className="h-3 w-3" />{job.customer_name}
                    </p>
                  )}
                  {job.address && (
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                      <MapPin className="h-3 w-3 shrink-0" />
                      <span className="truncate">{job.address}</span>
                    </p>
                  )}
                </div>

                {/* Workers */}
                {job.worker_names.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {job.worker_names.map((name, i) => (
                      <span key={i} className="text-xs bg-white/80 border rounded-full px-2 py-0.5 font-medium">
                        {name.split(' ').pop()}
                      </span>
                    ))}
                  </div>
                )}

                {/* Price + actions */}
                <div className="flex items-center justify-between mt-auto pt-2 border-t border-current/10 gap-2">
                  <span className="text-sm font-bold">
                    {job.contract_value > 0 ? fmt(job.contract_value) : '—'}
                  </span>

                  {/* Status toggle */}
                  <div className="flex gap-1">
                    {job.task_status !== 'in_progress' && (
                      <Button size="sm" variant="outline"
                        className="h-7 px-2 text-xs"
                        onClick={() => updateStatus.mutate({ id: job.task_id, status: 'in_progress' })}>
                        <Clock className="h-3 w-3 mr-1" />Làm
                      </Button>
                    )}
                    {job.task_status !== 'done' && (
                      <Button size="sm"
                        className="h-7 px-2 text-xs bg-green-600 hover:bg-green-700"
                        onClick={() => updateStatus.mutate({ id: job.task_id, status: 'done' })}>
                        <CheckCircle2 className="h-3 w-3 mr-1" />Xong
                      </Button>
                    )}
                    {job.task_status === 'done' && (
                      <Button size="sm" variant="outline"
                        className="h-7 px-2 text-xs"
                        onClick={() => updateStatus.mutate({ id: job.task_id, status: 'in_progress' })}>
                        Hoàn tác
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Floating button mobile */}
      <button
        onClick={() => setQuickOpen(true)}
        className="lg:hidden fixed bottom-6 right-6 w-14 h-14 bg-blue-600 text-white rounded-full shadow-xl flex items-center justify-center hover:bg-blue-700 active:scale-95 transition-all z-30"
        aria-label="Tạo nhanh"
      >
        <Zap className="h-6 w-6" />
      </button>

      <QuickServiceDialog open={quickOpen} onClose={() => setQuickOpen(false)} />
    </div>
  )
}
