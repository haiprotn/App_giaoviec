'use client'
import { useQuery } from '@tanstack/react-query'
import { api, fmt } from '@/lib/api'
import { Invoice } from '@/lib/types'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

const STATUS_MAP = {
  draft:   { label: 'Nháp',         color: 'bg-gray-100 text-gray-600' },
  sent:    { label: 'Đã gửi',       color: 'bg-blue-100 text-blue-700' },
  paid:    { label: 'Đã thanh toán', color: 'bg-green-100 text-green-700' },
  overdue: { label: 'Quá hạn',      color: 'bg-red-100 text-red-700' },
}

export default function InvoicesPage() {
  const { data = [], isLoading } = useQuery<Invoice[]>({
    queryKey: ['invoices'],
    queryFn: () => api.get('/invoices').then(r => r.data),
  })

  const totalUnpaid = data
    .filter(i => i.status !== 'paid')
    .reduce((s, i) => s + i.total_amount, 0)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Hóa đơn</h1>
        {totalUnpaid > 0 && (
          <p className="text-sm text-orange-600 font-medium">
            Chưa thu: {fmt(totalUnpaid)}
          </p>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Đang tải...</div>
          ) : data.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">Chưa có hóa đơn nào</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Số HĐ</TableHead>
                  <TableHead>Khách hàng</TableHead>
                  <TableHead className="hidden sm:table-cell">Đợt</TableHead>
                  <TableHead className="hidden md:table-cell">Giá trị</TableHead>
                  <TableHead className="hidden lg:table-cell">VAT</TableHead>
                  <TableHead>Tổng cộng</TableHead>
                  <TableHead className="hidden sm:table-cell">Ngày xuất</TableHead>
                  <TableHead>Trạng thái</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((inv) => {
                  const s = STATUS_MAP[inv.status]
                  return (
                    <TableRow key={inv.id}>
                      <TableCell className="font-mono text-xs font-medium">{inv.invoice_no}</TableCell>
                      <TableCell className="text-sm">{inv.client_name}</TableCell>
                      <TableCell className="text-center hidden sm:table-cell">Đợt {inv.payment_round}</TableCell>
                      <TableCell className="hidden md:table-cell">{fmt(inv.amount)}</TableCell>
                      <TableCell className="text-muted-foreground hidden lg:table-cell">{fmt(inv.vat_amount)}</TableCell>
                      <TableCell className="font-semibold text-sm">{fmt(inv.total_amount)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground hidden sm:table-cell">{inv.issued_date}</TableCell>
                      <TableCell>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${s.color}`}>{s.label}</span>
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
