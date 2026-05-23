'use client'
import { useQuery } from '@tanstack/react-query'
import { api, fmt } from '@/lib/api'
import { Project, ProjectCostSummary } from '@/lib/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, TrendingUp, TrendingDown } from 'lucide-react'
import Link from 'next/link'

function Progress({ value, max, color = 'blue' }: { value: number; max: number; color?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  const colors: Record<string, string> = {
    blue: 'bg-blue-500', green: 'bg-green-500', red: 'bg-red-500', orange: 'bg-orange-500',
  }
  return (
    <div className="w-full bg-slate-100 rounded-full h-2">
      <div className={`${colors[color]} h-2 rounded-full transition-all`} style={{ width: `${pct}%` }} />
    </div>
  )
}

export default function ProjectDetailPage({ params }: { params: { id: string } }) {
  const { data: project } = useQuery<Project>({
    queryKey: ['project', params.id],
    queryFn: () => api.get(`/projects/${params.id}`).then(r => r.data),
  })
  const { data: cost } = useQuery<ProjectCostSummary>({
    queryKey: ['project-cost', params.id],
    queryFn: () => api.get(`/projects/${params.id}/cost-summary`).then(r => r.data),
  })

  if (!project || !cost) return <div className="p-8 text-muted-foreground">Đang tải...</div>

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/projects"><ArrowLeft className="h-5 w-5 text-muted-foreground hover:text-foreground" /></Link>
        <div>
          <p className="text-xs text-muted-foreground font-mono">{project.code}</p>
          <h1 className="text-2xl font-bold">{project.name}</h1>
        </div>
      </div>

      {/* Info cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Giá trị HĐ', value: fmt(cost.contract_value) },
          { label: 'Tổng chi thực tế', value: fmt(cost.actual_total) },
          { label: 'Đã thu', value: fmt(cost.total_paid) },
          { label: 'Còn phải thu', value: fmt(cost.remaining_unpaid) },
        ].map(({ label, value }) => (
          <Card key={label}>
            <CardContent className="pt-4">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="text-xl font-bold mt-1">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Profit card */}
      <Card className={cost.profit_estimate >= 0 ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}>
        <CardContent className="pt-4 flex items-center justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Lợi nhuận ước tính</p>
            <p className={`text-2xl font-bold ${cost.profit_estimate >= 0 ? 'text-green-700' : 'text-red-700'}`}>
              {fmt(cost.profit_estimate)}
            </p>
          </div>
          <div className="text-right">
            {cost.profit_estimate >= 0
              ? <TrendingUp className="h-8 w-8 text-green-500" />
              : <TrendingDown className="h-8 w-8 text-red-500" />
            }
            <p className="text-lg font-bold mt-1">{cost.profit_rate.toFixed(1)}%</p>
          </div>
        </CardContent>
      </Card>

      {/* Chi phí breakdown */}
      <Card>
        <CardHeader><CardTitle className="text-base">Chi phí thực tế vs Dự toán</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {[
            { label: 'Nhân công', actual: cost.actual_labor, budget: project.budget_labor, color: 'blue' as const },
            { label: 'Vật tư', actual: cost.actual_material, budget: project.budget_material, color: 'orange' as const },
            { label: 'Phát sinh', actual: cost.actual_extra, budget: project.budget_other, color: 'red' as const },
          ].map(({ label, actual, budget, color }) => (
            <div key={label} className="space-y-1.5">
              <div className="flex justify-between text-sm">
                <span className="font-medium">{label}</span>
                <span>
                  <span className="font-semibold">{fmt(actual)}</span>
                  <span className="text-muted-foreground"> / {fmt(budget)}</span>
                </span>
              </div>
              <Progress value={actual} max={budget} color={actual > budget ? 'red' : color} />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Hoá đơn */}
      <Card>
        <CardHeader><CardTitle className="text-base">Hóa đơn & Thanh toán</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Tổng xuất HĐ</span>
            <span className="font-semibold">{fmt(cost.total_invoiced)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Đã thu</span>
            <span className="font-semibold text-green-600">{fmt(cost.total_paid)}</span>
          </div>
          <div className="flex justify-between text-sm border-t pt-2">
            <span className="font-medium">Còn phải thu</span>
            <span className="font-bold text-red-600">{fmt(cost.remaining_unpaid)}</span>
          </div>
          <Progress value={cost.total_paid} max={cost.total_invoiced} color="green" />
        </CardContent>
      </Card>
    </div>
  )
}
