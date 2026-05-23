'use client'
import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api, fmt } from '@/lib/api'
import { Customer, ProjectCategory, Worker } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  Zap, Building2, Wrench, UserCheck, Plus, X,
  Crown, CheckCircle2,
} from 'lucide-react'

// ─── Types ────────────────────────────────────────────────────────────────────
interface WorkerAssign { worker_id: string; role: 'leader' | 'member' }

interface QuickForm {
  title: string
  job_type: 'construction' | 'service'
  service_category: string
  category_id: string
  customer_id: string
  address: string
  description: string
  price: string
  work_date: string
  create_attendance: boolean
}

const today = () => new Date().toISOString().split('T')[0]

const EMPTY: QuickForm = {
  title: '', job_type: 'service', service_category: '',
  category_id: '', customer_id: '', address: '',
  description: '', price: '', work_date: today(),
  create_attendance: true,
}

// ─── Worker Picker ────────────────────────────────────────────────────────────
function WorkerPicker({
  workers, selected, onChange,
}: {
  workers: Worker[]
  selected: WorkerAssign[]
  onChange: (v: WorkerAssign[]) => void
}) {
  const [search, setSearch] = useState('')
  const filtered = workers.filter(w =>
    w.is_active &&
    (w.full_name.toLowerCase().includes(search.toLowerCase()) || w.code.includes(search))
  )
  const selectedIds = new Set(selected.map(s => s.worker_id))

  const toggle = (w: Worker) => {
    if (selectedIds.has(w.id)) {
      onChange(selected.filter(s => s.worker_id !== w.id))
    } else {
      // Người đầu tiên = leader, còn lại = member
      const role: 'leader' | 'member' = selected.length === 0 ? 'leader' : 'member'
      onChange([...selected, { worker_id: w.id, role }])
    }
  }

  const toggleRole = (id: string) => {
    onChange(selected.map(s =>
      s.worker_id === id
        ? { ...s, role: s.role === 'leader' ? 'member' : 'leader' }
        : s
    ))
  }

  return (
    <div className="space-y-2">
      <Label>Nhân viên thực hiện</Label>

      {/* Selected chips */}
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map(s => {
            const w = workers.find(ww => ww.id === s.worker_id)
            if (!w) return null
            return (
              <span key={s.worker_id}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                  s.role === 'leader'
                    ? 'bg-yellow-50 border-yellow-300 text-yellow-800'
                    : 'bg-blue-50 border-blue-200 text-blue-700'
                }`}
              >
                {s.role === 'leader' && <Crown className="h-3 w-3" />}
                {w.full_name.split(' ').pop()}
                <button onClick={() => toggleRole(s.worker_id)} title="Đổi vai trò">
                  {s.role === 'leader' ? '→NV' : '→TL'}
                </button>
                <button onClick={() => onChange(selected.filter(x => x.worker_id !== s.worker_id))}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            )
          })}
        </div>
      )}

      {/* Search */}
      <Input value={search} onChange={e => setSearch(e.target.value)}
        placeholder="Tìm nhân viên..." className="text-sm" />

      {/* Worker list */}
      <div className="max-h-40 overflow-y-auto border rounded-lg divide-y">
        {filtered.slice(0, 20).map(w => (
          <button key={w.id} type="button"
            onClick={() => toggle(w)}
            className={`w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-slate-50 transition-colors ${
              selectedIds.has(w.id) ? 'bg-blue-50' : ''
            }`}
          >
            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
              selectedIds.has(w.id) ? 'border-blue-500 bg-blue-500' : 'border-slate-300'
            }`}>
              {selectedIds.has(w.id) && <CheckCircle2 className="h-3.5 w-3.5 text-white" />}
            </div>
            <div>
              <p className="text-sm font-medium">{w.full_name}</p>
              <p className="text-xs text-muted-foreground">{w.code} · {fmt(w.daily_rate)}/ngày</p>
            </div>
          </button>
        ))}
        {filtered.length === 0 && (
          <p className="px-3 py-4 text-xs text-muted-foreground text-center">Không tìm thấy</p>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Người đầu tiên = Tổ trưởng. Bấm &ldquo;→TL/→NV&rdquo; để đổi vai trò.
      </p>
    </div>
  )
}

// ─── Quick Service Dialog ─────────────────────────────────────────────────────
export function QuickServiceDialog({
  open, onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const qc = useQueryClient()
  const [form, setForm] = useState<QuickForm>(EMPTY)
  const [workers, setWorkers] = useState<WorkerAssign[]>([])
  const [done, setDone] = useState<{ code: string; title: string } | null>(null)

  // Reset khi mở lại
  useEffect(() => {
    if (open) { setForm({ ...EMPTY, work_date: today() }); setWorkers([]); setDone(null) }
  }, [open])

  const { data: customers = [] } = useQuery<Customer[]>({
    queryKey: ['customers'],
    queryFn: () => api.get('/customers').then(r => r.data),
    enabled: open,
  })
  const { data: categories = [] } = useQuery<ProjectCategory[]>({
    queryKey: ['project-categories'],
    queryFn: () => api.get('/project-categories').then(r => r.data),
    enabled: open,
  })
  const { data: allWorkers = [] } = useQuery<Worker[]>({
    queryKey: ['workers'],
    queryFn: () => api.get('/workers').then(r => r.data),
    enabled: open,
  })

  const filteredCats = categories.filter(c => c.job_type === form.job_type)

  // Khi chọn khách hàng → auto điền địa chỉ
  const handleCustomer = (id: string) => {
    const c = customers.find(c => c.id === id)
    setForm(p => ({ ...p, customer_id: id, address: c?.address ?? p.address }))
  }

  const set = (k: keyof QuickForm) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm(p => ({ ...p, [k]: e.target.value }))

  const create = useMutation({
    mutationFn: () => api.post('/projects/quick', {
      title:            form.title,
      job_type:         form.job_type,
      service_category: form.service_category || undefined,
      category_id:      form.category_id || undefined,
      customer_id:      form.customer_id || undefined,
      address:          form.address || undefined,
      description:      form.description || undefined,
      price:            Number(form.price) || undefined,
      work_date:        form.work_date,
      create_attendance: form.create_attendance,
      workers,
    }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['projects'] })
      qc.invalidateQueries({ queryKey: ['tasks'] })
      qc.invalidateQueries({ queryKey: ['today-jobs'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      setDone({ code: res.data.project_code, title: res.data.task_title })
    },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { detail?: string } } }
      alert(e.response?.data?.detail ?? 'Tạo thất bại')
    },
  })

  const handleCreateAnother = () => {
    setForm(p => ({ ...EMPTY, work_date: p.work_date, job_type: p.job_type }))
    setWorkers([])
    setDone(null)
  }

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-yellow-500" />
            Tạo nhanh công việc
          </DialogTitle>
        </DialogHeader>

        {/* ── Thành công ── */}
        {done ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-8 w-8 text-green-600" />
            </div>
            <div>
              <p className="font-bold text-lg text-green-700">Tạo thành công!</p>
              <p className="text-sm text-muted-foreground mt-1">
                <span className="font-mono font-semibold">{done.code}</span> — {done.title}
              </p>
              {form.create_attendance && workers.length > 0 && (
                <p className="text-xs text-blue-600 mt-1">
                  Đã chấm công {workers.length} nhân viên cho ngày {form.work_date}
                </p>
              )}
            </div>
            <div className="flex gap-3 justify-center">
              <Button onClick={handleCreateAnother} variant="outline">
                <Plus className="mr-2 h-4 w-4" />Tạo thêm
              </Button>
              <Button onClick={onClose}>Xong</Button>
            </div>
          </div>
        ) : (
          /* ── Form ── */
          <div className="space-y-3 mt-1">

            {/* Job type */}
            <div className="grid grid-cols-2 gap-2">
              {([
                { v: 'service',      label: 'Dịch vụ',    sub: 'Camera, điện, nước...', icon: Wrench },
                { v: 'construction', label: 'Công trình',  sub: 'Xây dựng, sửa chữa',  icon: Building2 },
              ] as const).map(({ v, label, sub, icon: Icon }) => (
                <button key={v} type="button"
                  onClick={() => setForm(p => ({ ...p, job_type: v, category_id: '' }))}
                  className={`flex items-center gap-3 p-3 rounded-xl border-2 transition-colors text-left ${
                    form.job_type === v
                      ? (v === 'service' ? 'border-orange-400 bg-orange-50' : 'border-blue-400 bg-blue-50')
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <Icon className={`h-5 w-5 shrink-0 ${
                    form.job_type === v ? (v === 'service' ? 'text-orange-600' : 'text-blue-600') : 'text-slate-400'
                  }`} />
                  <div>
                    <p className="text-sm font-semibold">{label}</p>
                    <p className="text-xs text-muted-foreground">{sub}</p>
                  </div>
                </button>
              ))}
            </div>

            {/* Tên công việc */}
            <div>
              <Label>Tên công việc *</Label>
              <Input value={form.title} onChange={set('title')}
                placeholder={form.job_type === 'service' ? 'VD: Lắp camera 4 mắt nhà anh Tuấn' : 'VD: Sơn lại nhà Q7'}
                autoFocus />
            </div>

            {/* Loại danh mục */}
            {filteredCats.length > 0 && (
              <div>
                <Label>Loại / Danh mục</Label>
                <select value={form.category_id} onChange={set('category_id')}
                  className="w-full border rounded-lg px-3 py-2 text-sm mt-1">
                  <option value="">— Chọn loại —</option>
                  {filteredCats.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Khách hàng + Địa chỉ */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Khách hàng</Label>
                <select value={form.customer_id} onChange={e => handleCustomer(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm mt-1">
                  <option value="">— Chọn —</option>
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>{c.full_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Giá (VND)</Label>
                <Input type="number" value={form.price} onChange={set('price')} placeholder="0" />
              </div>
            </div>

            <div>
              <Label>Địa chỉ thi công</Label>
              <Input value={form.address} onChange={set('address')} placeholder="Địa chỉ..." />
            </div>

            <div>
              <Label>Ghi chú / Mô tả</Label>
              <Input value={form.description} onChange={set('description')} placeholder="Yêu cầu đặc biệt..." />
            </div>

            {/* Ngày + chấm công */}
            <div className="flex gap-3 items-end">
              <div className="flex-1">
                <Label>Ngày thực hiện</Label>
                <Input type="date" value={form.work_date} onChange={set('work_date')} />
              </div>
              <label className="flex items-center gap-2 pb-2 cursor-pointer select-none">
                <input type="checkbox" checked={form.create_attendance}
                  onChange={e => setForm(p => ({ ...p, create_attendance: e.target.checked }))}
                  className="w-4 h-4 rounded" />
                <span className="text-sm font-medium flex items-center gap-1">
                  <UserCheck className="h-4 w-4 text-green-600" />
                  Tự động chấm công
                </span>
              </label>
            </div>

            {/* Nhân viên */}
            <WorkerPicker workers={allWorkers} selected={workers} onChange={setWorkers} />

            {/* Submit */}
            <div className="flex gap-2 pt-2">
              <Button className="flex-1" size="lg"
                onClick={() => create.mutate()}
                disabled={!form.title || !form.work_date || create.isPending}
              >
                <Zap className="mr-2 h-4 w-4" />
                {create.isPending ? 'Đang tạo...' : `Tạo${workers.length > 0 ? ` & phân công ${workers.length} người` : ''}`}
              </Button>
              <Button variant="outline" size="lg" onClick={onClose}>Huỷ</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
