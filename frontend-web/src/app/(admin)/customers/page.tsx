'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Customer } from '@/lib/types'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Plus, Pencil, UserX, Users } from 'lucide-react'

// ─── Form Dialog ──────────────────────────────────────────────────────────────

type FormState = {
  full_name: string; phone: string; email: string
  address: string; tax_code: string; notes: string
}

const EMPTY: FormState = { full_name: '', phone: '', email: '', address: '', tax_code: '', notes: '' }

function CustomerDialog({ editing, onClose }: { editing?: Customer; onClose: () => void }) {
  const qc = useQueryClient()
  const [form, setForm] = useState<FormState>(
    editing ? { full_name: editing.full_name, phone: editing.phone ?? '', email: editing.email ?? '', address: editing.address ?? '', tax_code: editing.tax_code ?? '', notes: editing.notes ?? '' }
    : EMPTY
  )

  const save = useMutation({
    mutationFn: () => editing
      ? api.patch(`/customers/${editing.id}`, form)
      : api.post('/customers', form),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['customers'] }); onClose() },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { detail?: string } } }
      alert(e.response?.data?.detail ?? 'Lưu thất bại')
    },
  })

  const f = (k: keyof FormState) => ({
    value: form[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm(p => ({ ...p, [k]: e.target.value }))
  })

  return (
    <DialogContent className="max-w-lg">
      <DialogHeader>
        <DialogTitle>{editing ? 'Chỉnh sửa khách hàng' : 'Thêm khách hàng mới'}</DialogTitle>
      </DialogHeader>
      <div className="space-y-3 mt-2">
        <div><Label>Họ tên *</Label><Input {...f('full_name')} placeholder="Nguyễn Văn A" /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><Label>Số điện thoại</Label><Input {...f('phone')} placeholder="0909..." /></div>
          <div><Label>Email</Label><Input {...f('email')} placeholder="email@..." /></div>
        </div>
        <div><Label>Địa chỉ</Label><Input {...f('address')} placeholder="123 Đường..." /></div>
        <div><Label>Mã số thuế</Label><Input {...f('tax_code')} placeholder="0123456789" /></div>
        <div>
          <Label>Ghi chú</Label>
          <textarea {...f('notes')} rows={2}
            className="w-full border rounded-md px-3 py-2 text-sm mt-1 resize-none" />
        </div>
        <div className="flex gap-2 pt-1">
          <Button className="flex-1" onClick={() => save.mutate()} disabled={!form.full_name || save.isPending}>
            {save.isPending ? 'Đang lưu...' : (editing ? 'Cập nhật' : 'Thêm khách hàng')}
          </Button>
          <Button variant="outline" onClick={onClose}>Huỷ</Button>
        </div>
      </div>
    </DialogContent>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function CustomersPage() {
  const qc = useQueryClient()
  const [addOpen, setAddOpen]     = useState(false)
  const [editing, setEditing]     = useState<Customer | undefined>()
  const [search, setSearch]       = useState('')

  const { data = [], isLoading } = useQuery<Customer[]>({
    queryKey: ['customers'],
    queryFn: () => api.get('/customers').then(r => r.data),
  })

  const deactivate = useMutation({
    mutationFn: (id: string) => api.delete(`/customers/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['customers'] }),
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { detail?: string } } }
      alert(e.response?.data?.detail ?? 'Thao tác thất bại')
    },
  })

  const filtered = data.filter(c =>
    c.full_name.toLowerCase().includes(search.toLowerCase()) ||
    (c.phone ?? '').includes(search) ||
    (c.email ?? '').toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Khách hàng</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{data.length} khách hàng</p>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="mr-2 h-4 w-4" />Thêm khách hàng</Button>
          </DialogTrigger>
          <CustomerDialog onClose={() => setAddOpen(false)} />
        </Dialog>
      </div>

      {/* Edit dialog */}
      {editing && (
        <Dialog open={!!editing} onOpenChange={v => !v && setEditing(undefined)}>
          <CustomerDialog editing={editing} onClose={() => setEditing(undefined)} />
        </Dialog>
      )}

      {/* Search */}
      <Input
        placeholder="Tìm theo tên, SĐT, email..."
        value={search}
        onChange={e => setSearch(e.target.value)}
        className="max-w-sm"
      />

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Đang tải...</div>
          ) : filtered.length === 0 ? (
            <div className="p-12 text-center">
              <Users className="h-10 w-10 mx-auto text-slate-300 mb-3" />
              <p className="text-muted-foreground">{search ? 'Không tìm thấy kết quả' : 'Chưa có khách hàng nào'}</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="hidden sm:table-cell">Mã</TableHead>
                  <TableHead>Họ tên</TableHead>
                  <TableHead>Số điện thoại</TableHead>
                  <TableHead className="hidden md:table-cell">Email</TableHead>
                  <TableHead className="hidden lg:table-cell">Địa chỉ</TableHead>
                  <TableHead className="hidden lg:table-cell">MST</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map(c => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono text-xs text-muted-foreground hidden sm:table-cell">{c.code}</TableCell>
                    <TableCell>
                      <p className="font-medium text-sm">{c.full_name}</p>
                      {c.email && <p className="text-xs text-muted-foreground md:hidden truncate">{c.email}</p>}
                    </TableCell>
                    <TableCell className="text-sm">{c.phone ?? '—'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground hidden md:table-cell">{c.email ?? '—'}</TableCell>
                    <TableCell className="text-sm text-muted-foreground hidden lg:table-cell max-w-[180px] truncate">{c.address ?? '—'}</TableCell>
                    <TableCell className="text-sm font-mono hidden lg:table-cell">{c.tax_code ?? '—'}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setEditing(c)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-700"
                          onClick={() => confirm(`Xoá khách hàng: ${c.full_name}?`) && deactivate.mutate(c.id)}>
                          <UserX className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
