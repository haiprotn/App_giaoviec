'use client'
import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Project } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  ChevronLeft, ChevronRight, CalendarDays, X, Plus,
  Building2, Wrench, Loader2,
} from 'lucide-react'

// ─── Types ────────────────────────────────────────────────────────────────────
interface DayInfo {
  attendance_id: string
  project_id: string
  project_code: string
  project_name: string
  job_type: 'construction' | 'service'
  service_category: string | null
  shift: string
  hours: number
  status: string
}

interface WorkerRow {
  worker: { id: string; code: string; full_name: string }
  days: Record<string, DayInfo | null>
}

interface ScheduleData {
  dates: string[]
  schedule: WorkerRow[]
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const DAY_VN = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

function getWeekStart(d: Date) {
  const day = d.getDay()           // 0=CN
  const diff = day === 0 ? -6 : 1 - day   // về T2
  const mon = new Date(d)
  mon.setDate(d.getDate() + diff)
  mon.setHours(0, 0, 0, 0)
  return mon
}

function addDays(d: Date, n: number) {
  const r = new Date(d)
  r.setDate(r.getDate() + n)
  return r
}

function toISO(d: Date) {
  return d.toISOString().split('T')[0]
}

function fmtDay(iso: string) {
  const d = new Date(iso + 'T00:00:00')
  return `${DAY_VN[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`
}

function isToday(iso: string) {
  return iso === toISO(new Date())
}

const SERVICE_CAT_LABEL: Record<string, string> = {
  camera: '📷', network: '🌐', electrical: '⚡',
  plumbing: '🔧', ac: '❄️', other: '📋',
}

// ─── Cell ─────────────────────────────────────────────────────────────────────
function Cell({
  info, onAssign, onRemove,
}: {
  info: DayInfo | null | undefined
  onAssign: () => void
  onRemove: (id: string) => void
}) {
  if (!info) {
    return (
      <button
        onClick={onAssign}
        className="w-full h-full min-h-[52px] flex items-center justify-center rounded border border-dashed border-slate-200 hover:border-blue-400 hover:bg-blue-50 transition-colors group"
      >
        <Plus className="h-3 w-3 text-slate-300 group-hover:text-blue-400" />
      </button>
    )
  }

  const isService = info.job_type === 'service'
  return (
    <div className={`relative w-full min-h-[52px] rounded border px-2 py-1.5 text-xs leading-tight group
      ${isService
        ? 'bg-orange-50 border-orange-200 text-orange-900'
        : 'bg-blue-50 border-blue-200 text-blue-900'
      }`}
    >
      <button
        onClick={() => onRemove(info.attendance_id)}
        className="absolute top-0.5 right-0.5 opacity-0 group-hover:opacity-100 transition-opacity
          rounded-full p-0.5 hover:bg-red-100"
      >
        <X className="h-2.5 w-2.5 text-red-500" />
      </button>

      <div className="flex items-center gap-1 mb-0.5">
        {isService
          ? <Wrench className="h-2.5 w-2.5 text-orange-500 shrink-0" />
          : <Building2 className="h-2.5 w-2.5 text-blue-500 shrink-0" />
        }
        <span className="font-mono font-semibold">{info.project_code}</span>
        {isService && info.service_category && (
          <span>{SERVICE_CAT_LABEL[info.service_category] ?? ''}</span>
        )}
      </div>
      <p className="text-[10px] leading-tight opacity-75 line-clamp-2">{info.project_name}</p>
    </div>
  )
}

// ─── Assign Dialog ────────────────────────────────────────────────────────────
function AssignDialog({
  open, onClose, workerName, dateStr, onConfirm, loading,
}: {
  open: boolean
  onClose: () => void
  workerName: string
  dateStr: string
  onConfirm: (projectId: string, shift: string) => void
  loading: boolean
}) {
  const [projectId, setProjectId] = useState('')
  const [shift, setShift] = useState('full')

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ['projects'],
    queryFn: () => api.get('/projects').then(r => r.data),
    enabled: open,
  })

  const activeProjects = projects.filter(p => p.status !== 'cancelled')

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Phân công việc</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-2">
          <div className="bg-slate-50 rounded-lg p-3 text-sm space-y-1">
            <p><span className="text-muted-foreground">Nhân viên:</span> <strong>{workerName}</strong></p>
            <p><span className="text-muted-foreground">Ngày:</span> <strong>{fmtDay(dateStr)} ({dateStr})</strong></p>
          </div>

          <div>
            <Label>Công trình / Dịch vụ</Label>
            <select
              value={projectId}
              onChange={e => setProjectId(e.target.value)}
              className="w-full border rounded-md px-3 py-2 text-sm mt-1"
            >
              <option value="">— Chọn —</option>
              {activeProjects.map(p => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label>Ca làm</Label>
            <select
              value={shift}
              onChange={e => setShift(e.target.value)}
              className="w-full border rounded-md px-3 py-2 text-sm mt-1"
            >
              <option value="full">Cả ngày (8h)</option>
              <option value="half">Nửa ngày (4h)</option>
              <option value="overtime">Tăng ca</option>
            </select>
          </div>

          <div className="flex gap-2">
            <Button
              className="flex-1"
              disabled={!projectId || loading}
              onClick={() => onConfirm(projectId, shift)}
            >
              {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Đang lưu...</> : 'Xác nhận phân công'}
            </Button>
            <Button variant="outline" onClick={onClose}>Huỷ</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function SchedulePage() {
  const qc = useQueryClient()
  const [weekStart, setWeekStart] = useState(() => getWeekStart(new Date()))
  const [assignTarget, setAssignTarget] = useState<{ workerId: string; workerName: string; date: string } | null>(null)

  const fromDate = toISO(weekStart)
  const toDate   = toISO(addDays(weekStart, 6))

  const { data, isLoading } = useQuery<ScheduleData>({
    queryKey: ['schedule', fromDate],
    queryFn: () => api.get(`/attendance/schedule?from_date=${fromDate}&to_date=${toDate}`).then(r => r.data),
  })

  const onErr = (err: unknown) => {
    const e = err as { response?: { data?: { detail?: string } } }
    alert(e.response?.data?.detail ?? 'Thao tác thất bại')
  }

  const assign = useMutation({
    mutationFn: ({ workerId, projectId, date, shift }: { workerId: string; projectId: string; date: string; shift: string }) =>
      api.post('/attendance', {
        worker_id: workerId,
        project_id: projectId,
        work_date: date,
        shift,
        hours: shift === 'full' ? 8 : shift === 'half' ? 4 : 10,
        status: 'present',
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['schedule'] })
      setAssignTarget(null)
    },
    onError: onErr,
  })

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/attendance/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['schedule'] }),
    onError: onErr,
  })

  const dates = data?.dates ?? []

  // Stats nhanh
  const stats = useMemo(() => {
    if (!data) return { total: 0, assigned: 0, workers: 0 }
    const assigned = data.schedule.reduce((sum, row) =>
      sum + Object.values(row.days).filter(Boolean).length, 0)
    return {
      total: data.schedule.length * 7,
      assigned,
      workers: data.schedule.length,
    }
  }, [data])

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <CalendarDays className="h-6 w-6" /> Lịch phân công
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {stats.workers} nhân viên · {stats.assigned} ca đã phân công trong tuần
          </p>
        </div>

        {/* Week nav */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Button variant="outline" size="sm" onClick={() => setWeekStart(w => addDays(w, -7))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setWeekStart(getWeekStart(new Date()))}>
            Hôm nay
          </Button>
          <Button variant="outline" size="sm" onClick={() => setWeekStart(w => addDays(w, 7))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded bg-blue-200 inline-block" />
          Công trình
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded bg-orange-200 inline-block" />
          Dịch vụ
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded border border-dashed border-slate-300 inline-block" />
          Chưa phân công
        </span>
        <span className="text-xs ml-2">
          Hover vào ô đã phân công → nhấn ✕ để xoá
        </span>
      </div>

      {/* Grid */}
      <div className="rounded-xl border bg-white overflow-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-48 gap-2 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" /> Đang tải lịch...
          </div>
        ) : (
          <table className="w-full min-w-[800px] border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b">
                <th className="text-left px-4 py-3 text-sm font-semibold text-slate-600 w-40 sticky left-0 bg-slate-50 z-10 border-r">
                  Nhân viên
                </th>
                {dates.map(d => (
                  <th key={d} className={`px-2 py-3 text-center text-xs font-semibold w-[calc((100%-160px)/7)] ${
                    isToday(d) ? 'text-blue-600' : 'text-slate-500'
                  }`}>
                    <div className={`${isToday(d) ? 'bg-blue-600 text-white rounded-full px-2 py-0.5 inline-block' : ''}`}>
                      {fmtDay(d)}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data?.schedule.length === 0 && (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-muted-foreground">
                    Chưa có nhân viên nào. Thêm nhân viên tại trang &quot;Nhân viên&quot;.
                  </td>
                </tr>
              )}
              {data?.schedule.map((row, ri) => (
                <tr key={row.worker.id}
                  className={`border-b ${ri % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'} hover:bg-slate-50 transition-colors`}
                >
                  {/* Worker name — sticky */}
                  <td className={`px-4 py-2 sticky left-0 z-10 border-r ${ri % 2 === 0 ? 'bg-white' : 'bg-slate-50'}`}>
                    <p className="font-medium text-sm truncate max-w-[140px]">{row.worker.full_name}</p>
                    <p className="text-xs text-muted-foreground font-mono">{row.worker.code}</p>
                  </td>

                  {/* Day cells */}
                  {dates.map(d => (
                    <td key={d} className={`px-1.5 py-1.5 align-top ${isToday(d) ? 'bg-blue-50/30' : ''}`}>
                      <Cell
                        info={row.days[d]}
                        onAssign={() => setAssignTarget({
                          workerId: row.worker.id,
                          workerName: row.worker.full_name,
                          date: d,
                        })}
                        onRemove={(id) => {
                          if (confirm('Xoá phân công này?')) remove.mutate(id)
                        }}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Assign Dialog */}
      <AssignDialog
        open={!!assignTarget}
        onClose={() => setAssignTarget(null)}
        workerName={assignTarget?.workerName ?? ''}
        dateStr={assignTarget?.date ?? ''}
        loading={assign.isPending}
        onConfirm={(projectId, shift) => {
          if (!assignTarget) return
          assign.mutate({
            workerId: assignTarget.workerId,
            projectId,
            date: assignTarget.date,
            shift,
          })
        }}
      />
    </div>
  )
}
