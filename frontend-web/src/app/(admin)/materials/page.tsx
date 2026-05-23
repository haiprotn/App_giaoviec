'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api, fmt, fmtNum } from '@/lib/api'
import { Material } from '@/lib/types'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Plus, AlertTriangle } from 'lucide-react'

function CreateMaterialDialog() {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ name: '', unit: '', category: '', unit_price: '', min_stock: '' })

  const create = useMutation({
    mutationFn: (d: typeof form) => api.post('/materials', {
      ...d,
      unit_price: Number(d.unit_price) || 0,
      min_stock: Number(d.min_stock) || 0,
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['materials'] }); setOpen(false) },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { detail?: string } } }
      alert(e.response?.data?.detail ?? 'Thêm vật tư thất bại')
    },
  })

  const f = (k: keyof typeof form) => ({
    value: form[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm(p => ({ ...p, [k]: e.target.value }))
  })

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Plus className="mr-2 h-4 w-4" />Thêm vật tư</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>Thêm vật tư mới</DialogTitle></DialogHeader>
        <div className="space-y-3 mt-2">
          <div><Label>Tên vật tư *</Label><Input {...f('name')} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Đơn vị *</Label><Input placeholder="bao, cây, m3..." {...f('unit')} /></div>
            <div><Label>Danh mục</Label><Input placeholder="xi măng, sắt..." {...f('category')} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Đơn giá (VND)</Label><Input type="number" {...f('unit_price')} /></div>
            <div><Label>Tồn kho tối thiểu</Label><Input type="number" {...f('min_stock')} /></div>
          </div>
          <div className="flex gap-2 pt-2">
            <Button className="flex-1" onClick={() => create.mutate(form)} disabled={!form.name || !form.unit || create.isPending}>
              {create.isPending ? 'Đang thêm...' : 'Thêm vật tư'}
            </Button>
            <Button variant="outline" onClick={() => setOpen(false)}>Huỷ</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default function MaterialsPage() {
  const { data = [], isLoading } = useQuery<Material[]>({
    queryKey: ['materials'],
    queryFn: () => api.get('/materials').then(r => r.data),
  })

  const lowStock = data.filter(m => m.stock_qty <= m.min_stock && m.min_stock > 0)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Vật tư / Kho</h1>
          {lowStock.length > 0 && (
            <p className="text-sm text-orange-600 flex items-center gap-1 mt-1">
              <AlertTriangle className="h-3 w-3" />
              {lowStock.length} vật tư sắp hết tồn kho
            </p>
          )}
        </div>
        <CreateMaterialDialog />
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Đang tải...</div>
          ) : data.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">Chưa có vật tư nào</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="hidden sm:table-cell">Mã</TableHead>
                  <TableHead>Tên vật tư</TableHead>
                  <TableHead className="hidden md:table-cell">Danh mục</TableHead>
                  <TableHead>ĐVT</TableHead>
                  <TableHead className="hidden sm:table-cell">Đơn giá</TableHead>
                  <TableHead>Tồn kho</TableHead>
                  <TableHead className="hidden md:table-cell">Tối thiểu</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((m) => {
                  const low = m.min_stock > 0 && m.stock_qty <= m.min_stock
                  return (
                    <TableRow key={m.id} className={low ? 'bg-orange-50' : ''}>
                      <TableCell className="font-mono text-xs hidden sm:table-cell">{m.code}</TableCell>
                      <TableCell>
                        <p className="font-medium text-sm">
                          {m.name}
                          {low && <AlertTriangle className="inline ml-1.5 h-3 w-3 text-orange-500" />}
                        </p>
                        <p className="text-xs text-muted-foreground md:hidden">{m.category || ''}</p>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground hidden md:table-cell">{m.category || '—'}</TableCell>
                      <TableCell className="text-sm">{m.unit}</TableCell>
                      <TableCell className="hidden sm:table-cell">{fmt(m.unit_price)}</TableCell>
                      <TableCell className={`font-semibold text-sm ${low ? 'text-orange-600' : 'text-green-600'}`}>
                        {fmtNum(m.stock_qty)}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground hidden md:table-cell">{fmtNum(m.min_stock)}</TableCell>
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
