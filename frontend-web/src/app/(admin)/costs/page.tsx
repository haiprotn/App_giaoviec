'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api, fmt } from '@/lib/api'
import { StockMovement, ExtraCost } from '@/lib/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { CheckCircle, XCircle, Package, AlertCircle } from 'lucide-react'

const STATUS = {
  pending:  { label: 'Chờ duyệt', color: 'bg-yellow-100 text-yellow-800' },
  approved: { label: 'Đã duyệt',  color: 'bg-green-100 text-green-800' },
  rejected: { label: 'Từ chối',   color: 'bg-red-100 text-red-800' },
}

const MOVE_TYPE = { in: 'Nhập kho', out: 'Xuất kho', adjust: 'Điều chỉnh' }
const EXTRA_CAT: Record<string, string> = {
  machine: 'Máy móc', subcontract: 'Thầu phụ', transport: 'Vận chuyển',
  food: 'Ăn uống', tool: 'Dụng cụ', other: 'Khác',
}

function ApproveButtons({ onApprove, onReject, loading }: { onApprove: () => void; onReject: () => void; loading: boolean }) {
  return (
    <div className="flex gap-1">
      <Button size="sm" variant="outline" className="text-green-600 border-green-200 hover:bg-green-50 h-7 px-2"
        onClick={onApprove} disabled={loading}>
        <CheckCircle className="h-3 w-3" />
      </Button>
      <Button size="sm" variant="outline" className="text-red-600 border-red-200 hover:bg-red-50 h-7 px-2"
        onClick={onReject} disabled={loading}>
        <XCircle className="h-3 w-3" />
      </Button>
    </div>
  )
}

export default function CostsPage() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<'stock' | 'extra'>('stock')

  const { data: movements = [] } = useQuery<StockMovement[]>({
    queryKey: ['stock-movements'],
    queryFn: () => api.get('/costs/stock-movements').then(r => r.data),
  })

  const { data: extraCosts = [] } = useQuery<ExtraCost[]>({
    queryKey: ['extra-costs'],
    queryFn: () => api.get('/costs/extra').then(r => r.data),
  })

  const onErr = (err: unknown) => {
    const e = err as { response?: { data?: { detail?: string } } }
    alert(e.response?.data?.detail ?? 'Thao tác thất bại')
  }

  const approveMovement = useMutation({
    mutationFn: ({ id, action }: { id: string; action: string }) =>
      api.patch(`/costs/stock-movements/${id}/approve?action=${action}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['stock-movements'] }),
    onError: onErr,
  })

  const approveExtra = useMutation({
    mutationFn: ({ id, action }: { id: string; action: string }) =>
      api.patch(`/costs/extra/${id}/approve?action=${action}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['extra-costs'] }),
    onError: onErr,
  })

  const pendingMovements = movements.filter(m => m.status === 'pending').length
  const pendingExtra = extraCosts.filter(e => e.status === 'pending').length

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Chi phí & Kho</h1>

      {/* Tabs */}
      <div className="flex gap-2">
        <button
          onClick={() => setTab('stock')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            tab === 'stock' ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-50 border'
          }`}
        >
          <Package className="h-4 w-4" />
          Phiếu kho
          {pendingMovements > 0 && (
            <span className={`px-1.5 py-0.5 rounded-full text-xs ${tab === 'stock' ? 'bg-blue-500' : 'bg-orange-100 text-orange-700'}`}>
              {pendingMovements}
            </span>
          )}
        </button>
        <button
          onClick={() => setTab('extra')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            tab === 'extra' ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-50 border'
          }`}
        >
          <AlertCircle className="h-4 w-4" />
          Chi phí phát sinh
          {pendingExtra > 0 && (
            <span className={`px-1.5 py-0.5 rounded-full text-xs ${tab === 'extra' ? 'bg-blue-500' : 'bg-orange-100 text-orange-700'}`}>
              {pendingExtra}
            </span>
          )}
        </button>
      </div>

      {/* Stock movements */}
      {tab === 'stock' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Phiếu xuất / nhập kho</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {movements.length === 0 ? (
              <p className="p-6 text-center text-muted-foreground">Chưa có phiếu nào</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Loại</TableHead>
                    <TableHead>Số lượng</TableHead>
                    <TableHead>Thành tiền</TableHead>
                    <TableHead>Ngày</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movements.map((m) => {
                    const s = STATUS[m.status]
                    return (
                      <TableRow key={m.id}>
                        <TableCell>
                          <span className={`px-2 py-1 rounded text-xs font-medium ${
                            m.move_type === 'in' ? 'bg-blue-100 text-blue-700' :
                            m.move_type === 'out' ? 'bg-orange-100 text-orange-700' : 'bg-gray-100 text-gray-700'
                          }`}>
                            {MOVE_TYPE[m.move_type]}
                          </span>
                        </TableCell>
                        <TableCell className="font-medium">{m.qty}</TableCell>
                        <TableCell>{fmt(m.total_price)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{m.moved_date}</TableCell>
                        <TableCell>
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${s.color}`}>{s.label}</span>
                        </TableCell>
                        <TableCell>
                          {m.status === 'pending' && (
                            <ApproveButtons
                              loading={approveMovement.isPending}
                              onApprove={() => approveMovement.mutate({ id: m.id, action: 'approve' })}
                              onReject={() => approveMovement.mutate({ id: m.id, action: 'reject' })}
                            />
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Extra costs */}
      {tab === 'extra' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Chi phí phát sinh</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {extraCosts.length === 0 ? (
              <p className="p-6 text-center text-muted-foreground">Chưa có chi phí phát sinh</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tiêu đề</TableHead>
                    <TableHead>Danh mục</TableHead>
                    <TableHead>Số tiền</TableHead>
                    <TableHead>Ngày</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {extraCosts.map((e) => {
                    const s = STATUS[e.status]
                    return (
                      <TableRow key={e.id}>
                        <TableCell className="font-medium">{e.title}</TableCell>
                        <TableCell className="text-sm">{EXTRA_CAT[e.category] || e.category}</TableCell>
                        <TableCell className="font-medium">{fmt(e.amount)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">{e.cost_date}</TableCell>
                        <TableCell>
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${s.color}`}>{s.label}</span>
                        </TableCell>
                        <TableCell>
                          {e.status === 'pending' && (
                            <ApproveButtons
                              loading={approveExtra.isPending}
                              onApprove={() => approveExtra.mutate({ id: e.id, action: 'approve' })}
                              onReject={() => approveExtra.mutate({ id: e.id, action: 'reject' })}
                            />
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
