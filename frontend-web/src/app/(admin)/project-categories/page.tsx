'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { ProjectCategory } from '@/lib/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Building2, Wrench, Plus, Pencil, Trash2 } from 'lucide-react'

const COLORS = [
  '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
  '#06b6d4', '#f97316', '#84cc16', '#ec4899', '#6b7280',
]

type FormState = { name: string; job_type: string; color: string; description: string }
const EMPTY: FormState = { name: '', job_type: 'construction', color: '#3b82f6', description: '' }

function CategoryDialog({ editing, onClose }: { editing?: ProjectCategory; onClose: () => void }) {
  const qc = useQueryClient()
  const [form, setForm] = useState<FormState>(
    editing
      ? { name: editing.name, job_type: editing.job_type, color: editing.color, description: editing.description ?? '' }
      : EMPTY
  )

  const save = useMutation({
    mutationFn: () => editing
      ? api.patch(`/project-categories/${editing.id}`, form)
      : api.post('/project-categories', form),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['project-categories'] }); onClose() },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { detail?: string } } }
      alert(e.response?.data?.detail ?? 'Lưu thất bại')
    },
  })

  return (
    <DialogContent className="max-w-md">
      <DialogHeader>
        <DialogTitle>{editing ? 'Chỉnh sửa loại' : 'Thêm loại mới'}</DialogTitle>
      </DialogHeader>
      <div className="space-y-4 mt-2">
        <div>
          <Label>Tên loại *</Label>
          <Input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
            placeholder="Xây nhà dân, Camera, Điện dân dụng..." />
        </div>
        <div>
          <Label>Thuộc nhóm</Label>
          <div className="grid grid-cols-2 gap-2 mt-1">
            {[
              { v: 'construction', label: 'Công trình', icon: Building2 },
              { v: 'service',      label: 'Dịch vụ',    icon: Wrench },
            ].map(({ v, label, icon: Icon }) => (
              <button key={v} type="button" onClick={() => setForm(p => ({ ...p, job_type: v }))}
                className={`flex items-center gap-2 p-3 rounded-lg border-2 transition-colors ${
                  form.job_type === v ? 'border-blue-500 bg-blue-50' : 'border-slate-200 hover:border-slate-300'
                }`}>
                <Icon className={`h-4 w-4 ${form.job_type === v ? 'text-blue-600' : 'text-slate-400'}`} />
                <span className="text-sm font-medium">{label}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <Label>Màu nhận diện</Label>
          <div className="flex gap-2 flex-wrap mt-2">
            {COLORS.map(c => (
              <button key={c} type="button" onClick={() => setForm(p => ({ ...p, color: c }))}
                className={`w-7 h-7 rounded-full transition-transform ${form.color === c ? 'scale-125 ring-2 ring-offset-1 ring-slate-400' : 'hover:scale-110'}`}
                style={{ backgroundColor: c }} />
            ))}
          </div>
        </div>
        <div>
          <Label>Mô tả</Label>
          <Input value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))}
            placeholder="Mô tả ngắn..." />
        </div>
        <div className="flex gap-2 pt-1">
          <Button className="flex-1" onClick={() => save.mutate()} disabled={!form.name || save.isPending}>
            {save.isPending ? 'Đang lưu...' : (editing ? 'Cập nhật' : 'Thêm loại')}
          </Button>
          <Button variant="outline" onClick={onClose}>Huỷ</Button>
        </div>
      </div>
    </DialogContent>
  )
}

export default function ProjectCategoriesPage() {
  const qc = useQueryClient()
  const [addOpen, setAddOpen]   = useState(false)
  const [editing, setEditing]   = useState<ProjectCategory | undefined>()

  const { data = [], isLoading } = useQuery<ProjectCategory[]>({
    queryKey: ['project-categories'],
    queryFn: () => api.get('/project-categories').then(r => r.data),
  })

  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/project-categories/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['project-categories'] }),
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { detail?: string } } }
      alert(e.response?.data?.detail ?? 'Xoá thất bại')
    },
  })

  const construction = data.filter(c => c.job_type === 'construction')
  const service      = data.filter(c => c.job_type === 'service')

  const CategoryGroup = ({ title, icon: Icon, items }: { title: string; icon: React.ElementType; items: ProjectCategory[] }) => (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Icon className="h-4 w-4" />{title}
          <span className="text-xs font-normal text-muted-foreground">({items.length})</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">Chưa có loại nào</p>
        ) : (
          <div className="space-y-2">
            {items.map(cat => (
              <div key={cat.id} className="flex items-center gap-3 p-3 rounded-lg border bg-slate-50/50 hover:bg-slate-100/50 transition-colors">
                <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium">{cat.name}</p>
                  {cat.description && <p className="text-xs text-muted-foreground truncate">{cat.description}</p>}
                </div>
                <div className="flex gap-1 shrink-0">
                  <Button variant="ghost" size="sm" onClick={() => setEditing(cat)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="sm" className="text-red-500 hover:text-red-700"
                    onClick={() => confirm(`Xoá loại: ${cat.name}?`) && remove.mutate(cat.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Loại công trình & dịch vụ</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Quản lý các loại để phân loại công việc</p>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="mr-2 h-4 w-4" />Thêm loại mới</Button>
          </DialogTrigger>
          <CategoryDialog onClose={() => setAddOpen(false)} />
        </Dialog>
      </div>

      {editing && (
        <Dialog open={!!editing} onOpenChange={v => !v && setEditing(undefined)}>
          <CategoryDialog editing={editing} onClose={() => setEditing(undefined)} />
        </Dialog>
      )}

      {isLoading ? (
        <div className="p-8 text-center text-muted-foreground">Đang tải...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <CategoryGroup title="Công trình xây dựng" icon={Building2} items={construction} />
          <CategoryGroup title="Dịch vụ"             icon={Wrench}    items={service} />
        </div>
      )}
    </div>
  )
}
