'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api, fmt } from '@/lib/api'
import { Project, Customer, ProjectCategory, JobType, ServiceCategory } from '@/lib/types'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Plus, Eye, Building2, Wrench, Pencil } from 'lucide-react'
import Link from 'next/link'

// ─── Maps ────────────────────────────────────────────────────────────────────
const STATUS_MAP = {
  planning:  { label: 'Chuẩn bị',      color: 'bg-yellow-100 text-yellow-800' },
  active:    { label: 'Đang thực hiện', color: 'bg-blue-100 text-blue-800' },
  done:      { label: 'Hoàn thành',     color: 'bg-green-100 text-green-800' },
  cancelled: { label: 'Huỷ',            color: 'bg-red-100 text-red-800' },
}

const SERVICE_CAT_MAP: Record<ServiceCategory, string> = {
  camera: 'Camera/CCTV', network: 'Mạng/Network',
  electrical: 'Điện', plumbing: 'Nước', ac: 'Điều hòa', other: 'Khác',
}

// ─── Form type ────────────────────────────────────────────────────────────────
type FormState = {
  name: string; address: string; client_name: string; client_phone: string
  service_category: ServiceCategory | ''
  customer_id: string; category_id: string
  contract_value: string; budget_labor: string; budget_material: string; budget_other: string
  start_date: string; end_date: string; notes: string
}
const EMPTY_FORM: FormState = {
  name: '', address: '', client_name: '', client_phone: '', service_category: '',
  customer_id: '', category_id: '',
  contract_value: '', budget_labor: '', budget_material: '', budget_other: '',
  start_date: '', end_date: '', notes: '',
}

// ─── Project Form Dialog ──────────────────────────────────────────────────────
function ProjectFormDialog({
  editing, onClose,
}: {
  editing?: Project
  onClose: () => void
}) {
  const qc = useQueryClient()
  const [jobType, setJobType] = useState<JobType>(editing?.job_type ?? 'construction')
  const [form, setForm] = useState<FormState>(
    editing ? {
      name: editing.name, address: editing.address ?? '', client_name: editing.client_name ?? '',
      client_phone: editing.client_phone ?? '', service_category: (editing.service_category ?? '') as ServiceCategory | '',
      customer_id: editing.customer_id ?? '', category_id: editing.category_id ?? '',
      contract_value: String(editing.contract_value), budget_labor: String(editing.budget_labor),
      budget_material: String(editing.budget_material), budget_other: String(editing.budget_other),
      start_date: editing.start_date ?? '', end_date: editing.end_date ?? '', notes: editing.notes ?? '',
    } : EMPTY_FORM
  )

  const { data: customers = [] } = useQuery<Customer[]>({
    queryKey: ['customers'],
    queryFn: () => api.get('/customers').then(r => r.data),
  })
  const { data: categories = [] } = useQuery<ProjectCategory[]>({
    queryKey: ['project-categories'],
    queryFn: () => api.get('/project-categories').then(r => r.data),
  })
  const filteredCats = categories.filter(c => c.job_type === jobType)

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        name: form.name, job_type: jobType,
        service_category: jobType === 'service' && form.service_category ? form.service_category : undefined,
        customer_id: form.customer_id || undefined,
        category_id: form.category_id || undefined,
        address: form.address || undefined,
        client_name: form.client_name || undefined,
        client_phone: form.client_phone || undefined,
        contract_value: Number(form.contract_value) || 0,
        budget_labor: Number(form.budget_labor) || 0,
        budget_material: Number(form.budget_material) || 0,
        budget_other: Number(form.budget_other) || 0,
        start_date: form.start_date || undefined,
        end_date: form.end_date || undefined,
        notes: form.notes || undefined,
      }
      return editing ? api.patch(`/projects/${editing.id}`, payload) : api.post('/projects', payload)
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['projects'] }); onClose() },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { detail?: string } } }
      alert(e.response?.data?.detail ?? 'Lưu thất bại')
    },
  })

  const set = (k: keyof FormState) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm(p => ({ ...p, [k]: e.target.value }))

  return (
    <DialogContent className="max-w-xl max-h-[92vh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>{editing ? 'Chỉnh sửa công việc' : 'Tạo công việc mới'}</DialogTitle>
      </DialogHeader>

      {/* Loại */}
      {!editing && (
        <div className="grid grid-cols-2 gap-3 mt-2">
          {([
            { v: 'construction', label: 'Công trình', sub: 'Xây dựng, sửa chữa', icon: Building2 },
            { v: 'service',      label: 'Dịch vụ',    sub: 'Camera, mạng, điện...', icon: Wrench },
          ] as const).map(({ v, label, sub, icon: Icon }) => (
            <button key={v} type="button" onClick={() => { setJobType(v); setForm(p => ({ ...p, category_id: '' })) }}
              className={`flex flex-col items-center gap-1.5 p-4 rounded-lg border-2 transition-colors ${
                jobType === v ? (v === 'construction' ? 'border-blue-500 bg-blue-50' : 'border-orange-500 bg-orange-50') : 'border-slate-200 hover:border-slate-300'
              }`}>
              <Icon className={`h-6 w-6 ${jobType === v ? (v === 'construction' ? 'text-blue-600' : 'text-orange-600') : 'text-slate-400'}`} />
              <span className="text-sm font-semibold">{label}</span>
              <span className="text-xs text-muted-foreground">{sub}</span>
            </button>
          ))}
        </div>
      )}

      <div className="space-y-3 mt-1">
        {/* Tên */}
        <div>
          <Label>Tên {jobType === 'service' ? 'dịch vụ' : 'công trình'} *</Label>
          <Input value={form.name} onChange={set('name')} placeholder={jobType === 'service' ? 'Lắp camera nhà anh Tuấn...' : 'Nhà phố Q7...'} />
        </div>

        {/* Loại danh mục */}
        {filteredCats.length > 0 && (
          <div>
            <Label>Loại / danh mục</Label>
            <select value={form.category_id} onChange={set('category_id')} className="w-full border rounded-md px-3 py-2 text-sm mt-1">
              <option value="">— Chọn loại —</option>
              {filteredCats.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        )}

        {/* Service category cũ (fallback) */}
        {jobType === 'service' && filteredCats.length === 0 && (
          <div>
            <Label>Loại dịch vụ</Label>
            <select value={form.service_category} onChange={set('service_category')} className="w-full border rounded-md px-3 py-2 text-sm mt-1">
              <option value="">— Chọn —</option>
              {(Object.entries(SERVICE_CAT_MAP) as [ServiceCategory, string][]).map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </div>
        )}

        {/* Khách hàng */}
        <div>
          <Label>Khách hàng</Label>
          <select value={form.customer_id} onChange={set('customer_id')} className="w-full border rounded-md px-3 py-2 text-sm mt-1">
            <option value="">— Chọn hoặc nhập thủ công bên dưới —</option>
            {customers.map(c => (
              <option key={c.id} value={c.id}>{c.full_name}{c.phone ? ` • ${c.phone}` : ''}</option>
            ))}
          </select>
        </div>

        {/* Khách hàng thủ công (nếu không chọn từ list) */}
        {!form.customer_id && (
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-xs">Tên KH (thủ công)</Label><Input value={form.client_name} onChange={set('client_name')} /></div>
            <div><Label className="text-xs">SĐT KH</Label><Input value={form.client_phone} onChange={set('client_phone')} /></div>
          </div>
        )}

        <div><Label>Địa chỉ</Label><Input value={form.address} onChange={set('address')} /></div>

        <div>
          <Label>{jobType === 'service' ? 'Giá dịch vụ' : 'Giá trị hợp đồng'} (VND)</Label>
          <Input type="number" value={form.contract_value} onChange={set('contract_value')} />
        </div>

        {jobType === 'construction' && (
          <div className="grid grid-cols-3 gap-2">
            <div><Label className="text-xs">Dự toán nhân công</Label><Input type="number" value={form.budget_labor} onChange={set('budget_labor')} /></div>
            <div><Label className="text-xs">Dự toán vật tư</Label><Input type="number" value={form.budget_material} onChange={set('budget_material')} /></div>
            <div><Label className="text-xs">Dự toán khác</Label><Input type="number" value={form.budget_other} onChange={set('budget_other')} /></div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div><Label>Ngày bắt đầu</Label><Input type="date" value={form.start_date} onChange={set('start_date')} /></div>
          <div><Label>Ngày kết thúc</Label><Input type="date" value={form.end_date} onChange={set('end_date')} /></div>
        </div>

        <div>
          <Label>Ghi chú</Label>
          <textarea value={form.notes} onChange={set('notes')} rows={2}
            className="w-full border rounded-md px-3 py-2 text-sm mt-1 resize-none" />
        </div>

        <div className="flex gap-2 pt-1">
          <Button className="flex-1" onClick={() => save.mutate()} disabled={!form.name || save.isPending}>
            {save.isPending ? 'Đang lưu...' : (editing ? 'Cập nhật' : `Tạo ${jobType === 'service' ? 'dịch vụ' : 'công trình'}`)}
          </Button>
          <Button variant="outline" onClick={onClose}>Huỷ</Button>
        </div>
      </div>
    </DialogContent>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ProjectsPage() {
  const [filter, setFilter]   = useState<'all' | 'construction' | 'service'>('all')
  const [addOpen, setAddOpen] = useState(false)
  const [editing, setEditing] = useState<Project | undefined>()

  const { data = [], isLoading } = useQuery<Project[]>({
    queryKey: ['projects'],
    queryFn: () => api.get('/projects').then(r => r.data),
  })
  const { data: customers = [] } = useQuery<Customer[]>({
    queryKey: ['customers'],
    queryFn: () => api.get('/customers').then(r => r.data),
  })
  const { data: categories = [] } = useQuery<ProjectCategory[]>({
    queryKey: ['project-categories'],
    queryFn: () => api.get('/project-categories').then(r => r.data),
  })

  const customerMap = Object.fromEntries(customers.map(c => [c.id, c]))
  const categoryMap = Object.fromEntries(categories.map(c => [c.id, c]))

  const filtered = filter === 'all' ? data : data.filter(p => p.job_type === filter)
  const cCount = data.filter(p => p.job_type === 'construction').length
  const sCount = data.filter(p => p.job_type === 'service').length

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Công trình & Dịch vụ</h1>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="mr-2 h-4 w-4" />Tạo mới</Button>
          </DialogTrigger>
          <ProjectFormDialog onClose={() => setAddOpen(false)} />
        </Dialog>
      </div>

      {editing && (
        <Dialog open={!!editing} onOpenChange={v => !v && setEditing(undefined)}>
          <ProjectFormDialog editing={editing} onClose={() => setEditing(undefined)} />
        </Dialog>
      )}

      {/* Filter tabs */}
      <div className="flex gap-2 flex-wrap">
        {([
          { key: 'all',          label: `Tất cả (${data.length})` },
          { key: 'construction', label: `🏗️ Công trình (${cCount})` },
          { key: 'service',      label: `🔧 Dịch vụ (${sCount})` },
        ] as const).map(({ key, label }) => (
          <button key={key} onClick={() => setFilter(key)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              filter === key ? 'bg-blue-600 text-white' : 'bg-white border text-slate-600 hover:bg-slate-50'
            }`}>
            {label}
          </button>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Đang tải...</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">Không có dữ liệu</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mã</TableHead>
                  <TableHead>Loại</TableHead>
                  <TableHead>Tên</TableHead>
                  <TableHead>Khách hàng</TableHead>
                  <TableHead>Giá trị</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((p) => {
                  const s        = STATUS_MAP[p.status]
                  const customer = p.customer_id ? customerMap[p.customer_id] : null
                  const category = p.category_id ? categoryMap[p.category_id] : null
                  const clientName = customer?.full_name ?? p.client_name

                  return (
                    <TableRow key={p.id}>
                      <TableCell className="font-mono text-xs">{p.code}</TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-0.5">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                            p.job_type === 'service' ? 'bg-orange-100 text-orange-700' : 'bg-blue-100 text-blue-700'
                          }`}>
                            {p.job_type === 'service' ? 'Dịch vụ' : 'Công trình'}
                          </span>
                          {category && (
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: category.color }} />
                              {category.name}
                            </span>
                          )}
                          {!category && p.service_category && (
                            <span className="text-xs text-muted-foreground">{SERVICE_CAT_MAP[p.service_category]}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-medium max-w-[180px] truncate">{p.name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {clientName ?? '—'}
                      </TableCell>
                      <TableCell className="font-medium text-sm">{fmt(p.contract_value)}</TableCell>
                      <TableCell>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${s.color}`}>{s.label}</span>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setEditing(p)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Link href={`/projects/${p.id}`}>
                            <Button variant="ghost" size="sm"><Eye className="h-4 w-4" /></Button>
                          </Link>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
