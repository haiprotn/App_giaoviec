'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Project, Worker, TaskComment } from '@/lib/types'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Plus, ChevronDown, ChevronUp, Crown, MessageSquare, Send, Trash2 } from 'lucide-react'
import { useUser } from '@/lib/user-context'

interface TaskAssignee { worker_id: string; worker_code: string; worker_name: string; role: string }
interface Task {
  id: string; project_id: string; assigned_to: string | null
  title: string; description: string | null; status: string
  priority: string; worker_count: number; due_date: string | null
  notes: string | null; created_at: string; assignees: TaskAssignee[]
}

// ─── Comment Panel ────────────────────────────────────────────────────────────
function CommentPanel({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const qc = useQueryClient()
  const { user } = useUser()
  const [text, setText] = useState('')

  const { data: comments = [], isLoading } = useQuery<TaskComment[]>({
    queryKey: ['task-comments', taskId],
    queryFn: () => api.get(`/tasks/${taskId}/comments`).then(r => r.data),
  })

  const add = useMutation({
    mutationFn: () => api.post(`/tasks/${taskId}/comments`, { content: text }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['task-comments', taskId] }); setText('') },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { detail?: string } } }
      alert(e.response?.data?.detail ?? 'Gửi thất bại')
    },
  })

  const remove = useMutation({
    mutationFn: (commentId: string) => api.delete(`/tasks/${taskId}/comments/${commentId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['task-comments', taskId] }),
  })

  return (
    <div className="border-t bg-slate-50 px-4 py-3 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
          <MessageSquare className="h-4 w-4" /> Bình luận ({comments.length})
        </p>
        <button onClick={onClose} className="text-xs text-slate-400 hover:text-slate-600">Đóng</button>
      </div>

      <div className="space-y-2 max-h-48 overflow-y-auto">
        {isLoading && <p className="text-xs text-muted-foreground">Đang tải...</p>}
        {comments.map(c => (
          <div key={c.id} className="flex gap-2 group">
            <div className="w-7 h-7 rounded-full bg-blue-100 flex items-center justify-center shrink-0 text-xs font-bold text-blue-700">
              {(c.user_name ?? 'U').charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 bg-white rounded-lg px-3 py-2 border text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-xs text-slate-600">{c.user_name ?? 'Người dùng'}</span>
                <div className="flex items-center gap-1">
                  <span className="text-xs text-muted-foreground">
                    {new Date(c.created_at).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}
                  </span>
                  {user && (user.id === c.user_id || user.role !== 'staff') && (
                    <button onClick={() => remove.mutate(c.id)}
                      className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-600 transition-opacity">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
              <p className="mt-0.5 text-slate-700">{c.content}</p>
            </div>
          </div>
        ))}
        {!isLoading && comments.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-2">Chưa có bình luận nào</p>
        )}
      </div>

      <div className="flex gap-2">
        <Input value={text} onChange={e => setText(e.target.value)} placeholder="Viết bình luận..."
          className="text-sm" onKeyDown={e => e.key === 'Enter' && !e.shiftKey && text.trim() && add.mutate()} />
        <Button size="sm" onClick={() => add.mutate()} disabled={!text.trim() || add.isPending}>
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  pending:     { label: 'Chờ làm',    color: 'bg-yellow-100 text-yellow-800' },
  in_progress: { label: 'Đang làm',   color: 'bg-blue-100 text-blue-800' },
  done:        { label: 'Hoàn thành', color: 'bg-green-100 text-green-800' },
  cancelled:   { label: 'Huỷ',        color: 'bg-red-100 text-red-800' },
}
const PRIORITY_MAP: Record<string, string> = { low: '🟢', normal: '🟡', high: '🔴' }

// ─── Multi-select workers ─────────────────────────────────────────────────────
function WorkerMultiSelect({
  workers, selected, onChange,
}: {
  workers: Worker[]
  selected: { worker_id: string; role: string }[]
  onChange: (v: { worker_id: string; role: string }[]) => void
}) {
  const [open, setOpen] = useState(false)

  const toggle = (w: Worker) => {
    const exists = selected.find(s => s.worker_id === w.id)
    if (exists) {
      onChange(selected.filter(s => s.worker_id !== w.id))
    } else {
      onChange([...selected, { worker_id: w.id, role: selected.length === 0 ? 'leader' : 'member' }])
    }
  }

  const setLeader = (id: string) => {
    onChange(selected.map(s => ({ ...s, role: s.worker_id === id ? 'leader' : 'member' })))
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between border rounded-md px-3 py-2 text-sm text-left bg-white hover:bg-slate-50"
      >
        <span>
          {selected.length === 0
            ? 'Chọn người thực hiện...'
            : `${selected.length} người được chọn`}
        </span>
        {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>

      {open && (
        <div className="absolute z-50 w-full mt-1 bg-white border rounded-lg shadow-lg max-h-52 overflow-y-auto">
          {workers.filter(w => w.is_active).map(w => {
            const sel = selected.find(s => s.worker_id === w.id)
            return (
              <div key={w.id} className="flex items-center gap-2 px-3 py-2 hover:bg-slate-50">
                <input type="checkbox" checked={!!sel} onChange={() => toggle(w)}
                  className="h-4 w-4 rounded" />
                <span className="flex-1 text-sm">
                  <span className="font-mono text-xs text-muted-foreground mr-1">{w.code}</span>
                  {w.full_name}
                </span>
                {sel && (
                  <button
                    type="button"
                    onClick={() => setLeader(w.id)}
                    className={`text-xs px-1.5 py-0.5 rounded flex items-center gap-1 ${
                      sel.role === 'leader' ? 'bg-yellow-100 text-yellow-700' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <Crown className="h-3 w-3" />
                    {sel.role === 'leader' ? 'Trưởng nhóm' : 'Thành viên'}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Preview chips */}
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {selected.map(s => {
            const w = workers.find(x => x.id === s.worker_id)
            return (
              <span key={s.worker_id} className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${
                s.role === 'leader' ? 'bg-yellow-100 text-yellow-800' : 'bg-blue-100 text-blue-800'
              }`}>
                {s.role === 'leader' && <Crown className="h-2.5 w-2.5" />}
                {w?.full_name ?? s.worker_id.slice(0, 8)}
              </span>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ─── Create Task Dialog ───────────────────────────────────────────────────────
function CreateTaskDialog() {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [assignees, setAssignees] = useState<{ worker_id: string; role: string }[]>([])
  const [form, setForm] = useState({
    project_id: '', title: '', description: '', priority: 'normal',
    worker_count: '1', due_date: '', notes: '',
  })

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ['projects'],
    queryFn: () => api.get('/projects').then(r => r.data),
    enabled: open,
  })
  const { data: workers = [] } = useQuery<Worker[]>({
    queryKey: ['workers'],
    queryFn: () => api.get('/workers').then(r => r.data),
    enabled: open,
  })

  const create = useMutation({
    mutationFn: async () => {
      const task = await api.post('/tasks', {
        project_id:   form.project_id,
        title:        form.title,
        description:  form.description || undefined,
        priority:     form.priority,
        worker_count: Number(form.worker_count),
        due_date:     form.due_date || undefined,
        notes:        form.notes || undefined,
        assigned_to:  assignees.find(a => a.role === 'leader')?.worker_id || undefined,
      })
      if (assignees.length > 0) {
        await api.put(`/tasks/${task.data.id}/assignees`, assignees)
      }
      return task
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] })
      setOpen(false)
      setAssignees([])
      setForm({ project_id:'', title:'', description:'', priority:'normal', worker_count:'1', due_date:'', notes:'' })
    },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { detail?: string } } }
      alert(e.response?.data?.detail ?? 'Tạo công việc thất bại')
    },
  })

  const f = (k: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm(p => ({ ...p, [k]: e.target.value }))

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button><Plus className="mr-2 h-4 w-4" />Tạo công việc</Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Giao việc mới</DialogTitle></DialogHeader>
        <div className="space-y-3 mt-2">
          <div>
            <Label>Công trình / Dịch vụ *</Label>
            <select value={form.project_id} onChange={f('project_id')} className="w-full border rounded-md px-3 py-2 text-sm mt-1">
              <option value="">— Chọn —</option>
              {projects.filter(p => p.status !== 'cancelled').map(p => (
                <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
              ))}
            </select>
          </div>
          <div><Label>Tên công việc *</Label><Input value={form.title} onChange={f('title')} /></div>
          <div>
            <Label>Mô tả</Label>
            <textarea value={form.description} onChange={f('description')}
              className="w-full border rounded-md px-3 py-2 text-sm mt-1 min-h-[60px] resize-none" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Độ ưu tiên</Label>
              <select value={form.priority} onChange={f('priority')} className="w-full border rounded-md px-3 py-2 text-sm mt-1">
                <option value="low">🟢 Thấp</option>
                <option value="normal">🟡 Bình thường</option>
                <option value="high">🔴 Cao</option>
              </select>
            </div>
            <div><Label>Deadline</Label><Input type="date" value={form.due_date} onChange={f('due_date')} /></div>
          </div>
          <div>
            <Label>Người thực hiện</Label>
            <WorkerMultiSelect workers={workers} selected={assignees} onChange={setAssignees} />
          </div>
          <div className="flex gap-2 pt-2">
            <Button className="flex-1" onClick={() => create.mutate()}
              disabled={!form.project_id || !form.title || create.isPending}>
              {create.isPending ? 'Đang tạo...' : 'Tạo công việc'}
            </Button>
            <Button variant="outline" onClick={() => setOpen(false)}>Huỷ</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ─── Assignee badges ──────────────────────────────────────────────────────────
function AssigneeBadges({ assignees, assigned_to }: { assignees: TaskAssignee[]; assigned_to: string | null }) {
  if (assignees.length === 0) {
    if (!assigned_to) return <span className="text-xs text-muted-foreground">Chưa giao</span>
    return <span className="text-xs text-muted-foreground">{assigned_to.slice(0, 8)}...</span>
  }
  return (
    <div className="flex flex-wrap gap-1">
      {assignees.slice(0, 3).map(a => (
        <span key={a.worker_id} className={`text-xs px-1.5 py-0.5 rounded-full inline-flex items-center gap-0.5 ${
          a.role === 'leader' ? 'bg-yellow-100 text-yellow-800' : 'bg-blue-100 text-blue-800'
        }`}>
          {a.role === 'leader' && <Crown className="h-2.5 w-2.5" />}
          {a.worker_name.split(' ').pop()}
        </span>
      ))}
      {assignees.length > 3 && (
        <span className="text-xs text-muted-foreground">+{assignees.length - 3}</span>
      )}
    </div>
  )
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function TasksPage() {
  const qc = useQueryClient()
  const [filterStatus, setFilterStatus]   = useState('all')
  const [filterProject, setFilterProject] = useState('')
  const [openComment, setOpenComment]     = useState<string | null>(null)

  const { data: tasks = [], isLoading } = useQuery<Task[]>({
    queryKey: ['tasks', filterProject],
    queryFn: () => api.get('/tasks', { params: filterProject ? { project_id: filterProject } : {} }).then(r => r.data),
  })
  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ['projects'],
    queryFn: () => api.get('/projects').then(r => r.data),
  })

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/tasks/${id}/status?new_status=${status}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tasks'] }),
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { detail?: string } } }
      alert(e.response?.data?.detail ?? 'Cập nhật thất bại')
    },
  })

  const filtered = filterStatus === 'all' ? tasks : tasks.filter(t => t.status === filterStatus)

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Công việc</h1>
        <CreateTaskDialog />
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        {['all', 'pending', 'in_progress', 'done'].map(s => (
          <button key={s} onClick={() => setFilterStatus(s)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              filterStatus === s ? 'bg-blue-600 text-white' : 'bg-white border text-slate-600 hover:bg-slate-50'
            }`}>
            {s === 'all' ? `Tất cả (${tasks.length})` :
             s === 'pending' ? `Chờ làm (${tasks.filter(t => t.status === 'pending').length})` :
             s === 'in_progress' ? `Đang làm (${tasks.filter(t => t.status === 'in_progress').length})` :
             `Hoàn thành (${tasks.filter(t => t.status === 'done').length})`}
          </button>
        ))}
        <select value={filterProject} onChange={e => setFilterProject(e.target.value)}
          className="border rounded-lg px-3 py-1.5 text-sm bg-white ml-auto">
          <option value="">Tất cả công trình</option>
          {projects.map(p => <option key={p.id} value={p.id}>{p.code} — {p.name}</option>)}
        </select>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Đang tải...</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">Không có công việc nào</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Công việc</TableHead>
                  <TableHead className="hidden lg:table-cell">Người thực hiện</TableHead>
                  <TableHead className="hidden md:table-cell">Deadline</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="hidden sm:table-cell">Cập nhật</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map(t => {
                  const s = STATUS_MAP[t.status] ?? { label: t.status, color: 'bg-gray-100 text-gray-600' }
                  const isCommentOpen = openComment === t.id
                  return (
                    <>
                      <TableRow key={t.id} className={isCommentOpen ? 'bg-blue-50/30' : ''}>
                        <TableCell>
                          <p className="font-medium flex items-center gap-1.5">
                            <span>{PRIORITY_MAP[t.priority]}</span> {t.title}
                          </p>
                          {t.description && (
                            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{t.description}</p>
                          )}
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">
                          <AssigneeBadges assignees={t.assignees ?? []} assigned_to={t.assigned_to} />
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground hidden md:table-cell">
                          {t.due_date ?? '—'}
                        </TableCell>
                        <TableCell>
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${s.color}`}>{s.label}</span>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          <select value={t.status}
                            onChange={e => updateStatus.mutate({ id: t.id, status: e.target.value })}
                            className="text-xs border rounded px-2 py-1">
                            <option value="pending">Chờ làm</option>
                            <option value="in_progress">Đang làm</option>
                            <option value="done">Hoàn thành</option>
                            <option value="cancelled">Huỷ</option>
                          </select>
                        </TableCell>
                        <TableCell>
                          <button onClick={() => setOpenComment(isCommentOpen ? null : t.id)}
                            className={`flex items-center gap-1 text-xs px-2 py-1 rounded-lg transition-colors ${
                              isCommentOpen ? 'bg-blue-100 text-blue-700' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'
                            }`}>
                            <MessageSquare className="h-3.5 w-3.5" />
                          </button>
                        </TableCell>
                      </TableRow>
                      {isCommentOpen && (
                        <tr key={`comment-${t.id}`}>
                          <td colSpan={6} className="p-0">
                            <CommentPanel taskId={t.id} onClose={() => setOpenComment(null)} />
                          </td>
                        </tr>
                      )}
                    </>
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
