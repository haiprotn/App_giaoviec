'use client'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, fmt } from '@/lib/api'
import { Project } from '@/lib/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

export default function ReportsPage() {
  const [selectedProject, setSelectedProject] = useState('')

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ['projects'],
    queryFn: () => api.get('/projects').then(r => r.data),
  })

  const { data: costReport } = useQuery({
    queryKey: ['cost-report', selectedProject],
    queryFn: () => api.get(`/reports/project/${selectedProject}/cost`).then(r => r.data),
    enabled: !!selectedProject,
  })

  const payrollData = costReport?.payroll_by_month?.map((r: { month: number; year: number; total_salary: number; worker_count: number }) => ({
    name: `T${r.month}/${r.year}`,
    luong: r.total_salary / 1_000_000,
    congNhan: r.worker_count,
  })) ?? []

  const extraData = costReport?.extra_by_category?.map((r: { category: string; total: number }) => ({
    name: r.category,
    value: r.total / 1_000_000,
  })) ?? []

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Báo cáo</h1>

      <Card>
        <CardHeader><CardTitle className="text-base">Chọn công trình</CardTitle></CardHeader>
        <CardContent>
          <select
            className="w-full border rounded-md px-3 py-2 text-sm"
            value={selectedProject}
            onChange={e => setSelectedProject(e.target.value)}
          >
            <option value="">— Chọn công trình —</option>
            {projects.map(p => (
              <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
            ))}
          </select>
        </CardContent>
      </Card>

      {costReport && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chi phí phát sinh theo danh mục */}
            {extraData.length > 0 && (
              <Card>
                <CardHeader><CardTitle className="text-base">Chi phí phát sinh (triệu đồng)</CardTitle></CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={extraData} barSize={32}>
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis />
                      <Tooltip formatter={(v) => [`${Number(v).toFixed(1)} triệu`]} />
                      <Bar dataKey="value" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}

            {/* Lương theo tháng */}
            {payrollData.length > 0 && (
              <Card>
                <CardHeader><CardTitle className="text-base">Lương theo tháng (triệu đồng)</CardTitle></CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={payrollData} barSize={32}>
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis />
                      <Tooltip formatter={(v) => [`${Number(v).toFixed(1)} triệu`]} />
                      <Bar dataKey="luong" fill="#3b82f6" name="Lương" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Vật tư theo loại */}
          {costReport.material_by_type?.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-base">Vật tư theo loại giao dịch</CardTitle></CardHeader>
              <CardContent>
                <div className="flex gap-6">
                  {costReport.material_by_type.map((r: { move_type: string; total: number; count: number }) => (
                    <div key={r.move_type} className="text-center">
                      <p className="text-xs text-muted-foreground">
                        {r.move_type === 'in' ? 'Nhập kho' : r.move_type === 'out' ? 'Xuất kho' : 'Điều chỉnh'}
                      </p>
                      <p className="text-xl font-bold">{fmt(r.total)}</p>
                      <p className="text-xs text-muted-foreground">{r.count} phiếu</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}

      {!selectedProject && (
        <div className="text-center py-16 text-muted-foreground">
          Chọn một công trình để xem báo cáo chi phí
        </div>
      )}
    </div>
  )
}
