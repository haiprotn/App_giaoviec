'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api, fmt } from '@/lib/api'
import { Worker } from '@/lib/types'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Plus, UserX } from 'lucide-react'

const TYPE_MAP: Record<string, string> = {
  fulltime: 'Chính thức', parttime: 'Bán thời gian', contractor: 'Khoán',
}

function CreateWorkerDialog() {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ full_name: '', phone: '', worker_type: 'fulltime', daily_rate: '', id_card: '' })

  const create = useMutation({
    mutationFn: (d: typeof form) => api.post('/workers', { ...d, daily_rate: Number(d.daily_rate) || 400000 }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['workers'] }); setOpen(false) },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { detail?: string } } }
      alert(e.response?.data?.detail ?? 'Thêm công nhân thất bại')
    },
  })

  const f = (k: keyof typeof form) => ({
    value: form[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm(p => ({ ...p, [k]: e.target.value }))
  })

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Plus className="mr-2 h-4 w-4" />Thêm công nhân</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Thêm công nhân mới</DialogTitle></DialogHeader>
        <div className="space-y-3 mt-2">
          <div><Label>Họ tên *</Label><Input {...f('full_name')} /></div>
          <div><Label>Số điện thoại *</Label><Input {...f('phone')} /></div>
          <div><Label>CCCD / CMND</Label><Input {...f('id_card')} /></div>
          <div>
            <Label>Loại hợp đồng</Label>
            <select {...f('worker_type')} className="w-full border rounded-md px-3 py-2 text-sm mt-1">
              <option value="fulltime">Chính thức</option>
              <option value="parttime">Bán thời gian</option>
              <option value="contractor">Khoán</option>
            </select>
          </div>
          <div><Label>Lương ngày (VND)</Label><Input type="number" {...f('daily_rate')} placeholder="400000" /></div>
          <div className="flex gap-2 pt-2">
            <Button className="flex-1" onClick={() => create.mutate(form)} disabled={!form.full_name || !form.phone || create.isPending}>
              {create.isPending ? 'Đang thêm...' : 'Thêm công nhân'}
            </Button>
            <Button variant="outline" onClick={() => setOpen(false)}>Huỷ</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default function WorkersPage() {
  const qc = useQueryClient()
  const { data = [], isLoading } = useQuery<Worker[]>({
    queryKey: ['workers'],
    queryFn: () => api.get('/workers').then(r => r.data),
  })

  const deactivate = useMutation({
    mutationFn: (id: string) => api.delete(`/workers/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['workers'] }),
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { detail?: string } } }
      alert(e.response?.data?.detail ?? 'Thao tác thất bại')
    },
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Công nhân</h1>
        <CreateWorkerDialog />
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Đang tải...</div>
          ) : data.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">Chưa có công nhân nào</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="hidden sm:table-cell">Mã</TableHead>
                  <TableHead>Họ tên</TableHead>
                  <TableHead>SĐT</TableHead>
                  <TableHead className="hidden md:table-cell">Loại</TableHead>
                  <TableHead>Lương ngày</TableHead>
                  <TableHead className="hidden sm:table-cell">Trạng thái</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((w) => (
                  <TableRow key={w.id}>
                    <TableCell className="font-mono text-xs hidden sm:table-cell">{w.code}</TableCell>
                    <TableCell>
                      <p className="font-medium text-sm">{w.full_name}</p>
                      <span className={`sm:hidden text-xs px-1.5 py-0.5 rounded-full font-medium ${w.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                        {w.is_active ? 'Đang làm' : 'Nghỉ việc'}
                      </span>
                    </TableCell>
                    <TableCell className="text-sm">{w.phone}</TableCell>
                    <TableCell className="text-sm hidden md:table-cell">{TYPE_MAP[w.worker_type]}</TableCell>
                    <TableCell className="font-medium text-sm">{fmt(w.daily_rate)}</TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${w.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-500'}`}>
                        {w.is_active ? 'Đang làm' : 'Nghỉ việc'}
                      </span>
                    </TableCell>
                    <TableCell>
                      {w.is_active && (
                        <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-700"
                          onClick={() => { if (confirm(`Ngừng hoạt động: ${w.full_name}?`)) deactivate.mutate(w.id) }}>
                          <UserX className="h-4 w-4" />
                        </Button>
                      )}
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
