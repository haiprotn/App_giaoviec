'use client'
import { useState, useEffect } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { CheckSquare, Square, Loader2, CheckCircle, AlertCircle } from 'lucide-react'

interface WorkerRow { id: string; code: string; full_name: string }
interface ScheduleDay {
  attendance_id: string; project_id: string; project_code: string
  project_name: string; job_type: string
}
interface ScheduleRow { worker: WorkerRow; days: Record<string, ScheduleDay | null> }

type AttStatus = 'present' | 'absent' | 'leave'
type AttShift  = 'full' | 'half' | 'overtime'

interface RowState { selected: boolean; status: AttStatus; shift: AttShift; note: string }

const STATUS_OPTS: { value: AttStatus; label: string }[] = [
  { value: 'present', label: '✅ Có mặt' },
  { value: 'absent',  label: '❌ Vắng mặt' },
  { value: 'leave',   label: '📋 Nghỉ phép' },
]
const SHIFT_OPTS: { value: AttShift; label: string }[] = [
  { value: 'full',     label: 'Cả ngày (8h)' },
  { value: 'half',     label: 'Nửa ngày (4h)' },
  { value: 'overtime', label: 'Tăng ca (10h)' },
]

export default function BulkAttendancePage() {
  const today = new Date().toISOString().split('T')[0]
  const [date, setDate] = useState(today)
  const [projectId, setProjectId] = useState('')
  const [globalNote, setGlobalNote] = useState('')
  const [rows, setRows] = useState<Record<string, RowState>>({})
  const [result, setResult] = useState<{ created: number; skipped: number; errors: number } | null>(null)

  // Lấy lịch phân công ngày đã chọn
  const { data: schedule, isLoading: schedLoading } = useQuery<{ dates: string[]; schedule: ScheduleRow[] }>({
    queryKey: ['schedule-bulk', date],
    queryFn: () => api.get(`/attendance/schedule?from_date=${date}&to_date=${date}`).then(r => r.data),
    enabled: !!date,
  })

  // Lấy projects
  const { data: projects = [] } = useQuery<{ id: string; code: string; name: string; status: string }[]>({
    queryKey: ['projects'],
    queryFn: () => api.get('/projects').then(r => r.data),
  })

  // Khi lịch load xong → khởi tạo rows từ nhân viên có trong lịch ngày đó
  useEffect(() => {
    if (!schedule) return
    const workers = schedule.schedule

    // Nếu có projectId filter → chỉ lấy worker trong project đó
    const dayInfo = workers.map(row => ({
      worker: row.worker,
      dayAssignment: row.days[date] ?? null,
    }))

    const filtered = projectId
      ? dayInfo.filter(d => d.dayAssignment?.project_id === projectId)
      : dayInfo

    const init: Record<string, RowState> = {}
    filtered.forEach(({ worker }) => {
      if (!init[worker.id]) {
        init[worker.id] = {
          selected: true,
          status:   'present',
          shift:    'full',
          note:     '',
        }
      }
    })
    setRows(init)
  }, [schedule, date, projectId])

  const allWorkers = schedule?.schedule ?? []
  const relevantWorkers = projectId
    ? allWorkers.filter(r => r.days[date]?.project_id === projectId)
    : allWorkers

  const selectedCount = Object.values(rows).filter(r => r.selected).length

  // Chọn tất cả / bỏ tất cả
  const toggleAll = () => {
    const allSelected = Object.values(rows).every(r => r.selected)
    setRows(prev => Object.fromEntries(
      Object.entries(prev).map(([id, r]) => [id, { ...r, selected: !allSelected }])
    ))
  }

  // Áp dụng status hàng loạt
  const applyStatusAll = (status: AttStatus) => {
    setRows(prev => Object.fromEntries(
      Object.entries(prev).map(([id, r]) => [id, r.selected ? { ...r, status } : r])
    ))
  }

  const setRow = (workerId: string, patch: Partial<RowState>) => {
    setRows(prev => ({ ...prev, [workerId]: { ...prev[workerId], ...patch } }))
  }

  const bulk = useMutation({
    mutationFn: () => {
      const selected = Object.entries(rows)
        .filter(([, r]) => r.selected)
        .map(([worker_id, r]) => ({
          worker_id,
          status: r.status,
          shift:  r.shift,
          note:   r.note || undefined,
        }))
      return api.post('/attendance/bulk', {
        date,
        project_id: projectId,
        worker_statuses: selected,
        note: globalNote || undefined,
      })
    },
    onSuccess: res => {
      setResult(res.data)
    },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { detail?: string } } }
      alert(e.response?.data?.detail ?? 'Chấm công thất bại')
    },
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Chấm công hàng loạt</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Load lịch phân công → tích chọn → chấm một lần
        </p>
      </div>

      {/* Config row */}
      <Card>
        <CardContent className="pt-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label>Ngày chấm công</Label>
              <Input type="date" value={date} onChange={e => { setDate(e.target.value); setResult(null) }} className="mt-1" />
            </div>
            <div>
              <Label>Lọc theo công trình (tuỳ chọn)</Label>
              <select value={projectId} onChange={e => setProjectId(e.target.value)}
                className="w-full border rounded-md px-3 py-2 text-sm mt-1">
                <option value="">— Tất cả —</option>
                {projects.filter(p => p.status !== 'cancelled').map(p => (
                  <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <Label>Ghi chú chung</Label>
              <Input value={globalNote} onChange={e => setGlobalNote(e.target.value)}
                placeholder="VD: Trời mưa, thi công chậm" className="mt-1" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Kết quả */}
      {result && (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="pt-4 flex items-center gap-4">
            <CheckCircle className="h-6 w-6 text-green-600" />
            <div>
              <p className="font-semibold text-green-800">Chấm công hoàn tất</p>
              <p className="text-sm text-green-700">
                Tạo mới: <strong>{result.created}</strong> bản ghi ·
                Bỏ qua (đã có): <strong>{result.skipped}</strong> ·
                Lỗi: <strong>{result.errors}</strong>
              </p>
            </div>
            <Button variant="outline" size="sm" className="ml-auto" onClick={() => setResult(null)}>
              Chấm tiếp
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Bảng nhân viên */}
      {schedLoading ? (
        <Card><CardContent className="py-12 flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" /> Đang tải lịch...
        </CardContent></Card>
      ) : relevantWorkers.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">
          <AlertCircle className="h-8 w-8 mx-auto mb-2 text-slate-300" />
          Không có nhân viên nào trong lịch phân công ngày này.<br />
          <span className="text-sm">Hãy phân công trước tại trang <strong>Lịch phân công</strong>.</span>
        </CardContent></Card>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <CardTitle className="text-base">
                {relevantWorkers.length} nhân viên · {selectedCount} được chọn
              </CardTitle>
              <div className="flex gap-2 flex-wrap">
                <Button variant="outline" size="sm" onClick={toggleAll}>
                  {Object.values(rows).every(r => r.selected) ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
                </Button>
                <span className="text-xs text-muted-foreground self-center">Áp dụng hàng loạt:</span>
                {STATUS_OPTS.map(o => (
                  <Button key={o.value} variant="outline" size="sm"
                    onClick={() => applyStatusAll(o.value)}>
                    {o.label}
                  </Button>
                ))}
              </div>
            </div>
          </CardHeader>
          {/* ── Desktop: table ─────────────────────────────── */}
          <CardContent className="p-0 hidden md:block">
            <table className="w-full">
              <thead className="border-b bg-slate-50">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500 w-8"></th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500">Nhân viên</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500">Phân công</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500 w-36">Trạng thái</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500 w-36">Ca làm</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold text-slate-500">Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {relevantWorkers.map((row, i) => {
                  const r = rows[row.worker.id]
                  const assignment = row.days[date]
                  if (!r) return null
                  return (
                    <tr key={row.worker.id}
                      className={`border-b transition-colors ${i % 2 === 0 ? 'bg-white' : 'bg-slate-50/40'} ${!r.selected ? 'opacity-50' : ''}`}
                    >
                      <td className="px-4 py-2.5">
                        <button onClick={() => setRow(row.worker.id, { selected: !r.selected })}>
                          {r.selected ? <CheckSquare className="h-5 w-5 text-blue-600" /> : <Square className="h-5 w-5 text-slate-300" />}
                        </button>
                      </td>
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-sm">{row.worker.full_name}</p>
                        <p className="text-xs text-muted-foreground font-mono">{row.worker.code}</p>
                      </td>
                      <td className="px-4 py-2.5 text-sm">
                        {assignment ? (
                          <span className={`px-2 py-0.5 rounded text-xs font-medium ${assignment.job_type === 'service' ? 'bg-orange-100 text-orange-700' : 'bg-blue-100 text-blue-700'}`}>
                            {assignment.project_code}
                          </span>
                        ) : <span className="text-muted-foreground text-xs">Chưa phân công</span>}
                      </td>
                      <td className="px-4 py-2.5">
                        <select value={r.status} onChange={e => setRow(row.worker.id, { status: e.target.value as AttStatus })}
                          className="w-full text-xs border rounded px-2 py-1.5 bg-white" disabled={!r.selected}>
                          {STATUS_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </td>
                      <td className="px-4 py-2.5">
                        <select value={r.shift} onChange={e => setRow(row.worker.id, { shift: e.target.value as AttShift })}
                          className="w-full text-xs border rounded px-2 py-1.5 bg-white" disabled={!r.selected || r.status !== 'present'}>
                          {SHIFT_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </td>
                      <td className="px-4 py-2.5">
                        <Input value={r.note} onChange={e => setRow(row.worker.id, { note: e.target.value })}
                          placeholder="Ghi chú..." className="h-7 text-xs" disabled={!r.selected} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </CardContent>

          {/* ── Mobile: card list ───────────────────────────── */}
          <CardContent className="p-3 md:hidden space-y-2">
            {relevantWorkers.map((row) => {
              const r = rows[row.worker.id]
              const assignment = row.days[date]
              if (!r) return null
              return (
                <div key={row.worker.id}
                  className={`rounded-xl border p-3 transition-colors ${r.selected ? 'bg-white border-blue-200' : 'bg-slate-50 opacity-60'}`}
                >
                  {/* Row 1: checkbox + tên + badge */}
                  <div className="flex items-center gap-2 mb-2">
                    <button onClick={() => setRow(row.worker.id, { selected: !r.selected })} className="shrink-0">
                      {r.selected ? <CheckSquare className="h-5 w-5 text-blue-600" /> : <Square className="h-5 w-5 text-slate-300" />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm truncate">{row.worker.full_name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{row.worker.code}</p>
                    </div>
                    {assignment ? (
                      <span className={`shrink-0 px-2 py-0.5 rounded text-xs font-medium ${assignment.job_type === 'service' ? 'bg-orange-100 text-orange-700' : 'bg-blue-100 text-blue-700'}`}>
                        {assignment.project_code}
                      </span>
                    ) : <span className="text-xs text-muted-foreground">Chưa PC</span>}
                  </div>
                  {/* Row 2: status + shift */}
                  <div className="grid grid-cols-2 gap-2">
                    <select value={r.status} onChange={e => setRow(row.worker.id, { status: e.target.value as AttStatus })}
                      className="text-xs border rounded px-2 py-1.5 bg-white w-full" disabled={!r.selected}>
                      {STATUS_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    <select value={r.shift} onChange={e => setRow(row.worker.id, { shift: e.target.value as AttShift })}
                      className="text-xs border rounded px-2 py-1.5 bg-white w-full" disabled={!r.selected || r.status !== 'present'}>
                      {SHIFT_OPTS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}

      {/* Submit */}
      {relevantWorkers.length > 0 && !result && (
        <div className="flex justify-end">
          <Button
            size="lg"
            disabled={selectedCount === 0 || bulk.isPending}
            onClick={() => bulk.mutate()}
          >
            {bulk.isPending
              ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Đang chấm công...</>
              : `Chấm công ${selectedCount} người`
            }
          </Button>
        </div>
      )}
    </div>
  )
}
