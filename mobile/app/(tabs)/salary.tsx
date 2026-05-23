import { useState, useEffect } from 'react'
import {
  View, Text, ScrollView, StyleSheet, ActivityIndicator, RefreshControl,
} from 'react-native'
import { api, fmt } from '@/services/api'
import type { SalaryInfo } from '@/types'

const STATUS_MAP: Record<string, { label: string; color: string; bg: string }> = {
  draft:     { label: 'Nháp',        color: '#6b7280', bg: '#f3f4f6' },
  confirmed: { label: 'Đã xác nhận', color: '#1d4ed8', bg: '#dbeafe' },
  paid:      { label: 'Đã thanh toán', color: '#166534', bg: '#dcfce7' },
}

function InfoRow({ label, value, bold, accent }: { label: string; value: string; bold?: boolean; accent?: string }) {
  return (
    <View style={sr.row}>
      <Text style={sr.label}>{label}</Text>
      <Text style={[sr.value, bold && sr.bold, accent ? { color: accent } : {}]}>{value}</Text>
    </View>
  )
}

export default function SalaryScreen() {
  const [data, setData]         = useState<SalaryInfo | null>(null)
  const [history, setHistory]   = useState<{ month: number; year: number; gross: number; net: number }[]>([])
  const [loading, setLoading]   = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  async function load() {
    try {
      const [cur, hist] = await Promise.all([
        api.get('/mobile/salary/current'),
        api.get('/mobile/salary/history'),
      ])
      setData(cur.data)
      setHistory(hist.data)
    } catch {} finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => { load() }, [])

  if (loading) return (
    <View style={sr.center}>
      <ActivityIndicator size="large" color="#2563eb" />
      <Text style={{ color: '#9ca3af', marginTop: 12 }}>Đang tải thông tin lương...</Text>
    </View>
  )

  const MONTH_NAMES = ['Tháng 1','Tháng 2','Tháng 3','Tháng 4','Tháng 5','Tháng 6','Tháng 7','Tháng 8','Tháng 9','Tháng 10','Tháng 11','Tháng 12']

  return (
    <ScrollView
      style={sr.root}
      contentContainerStyle={sr.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load() }} />}
    >
      {data ? (
        <>
          {/* Tháng hiện tại */}
          <View style={sr.card}>
            <Text style={sr.cardTitle}>
              {MONTH_NAMES[(data.month - 1)]} {data.year} · {data.worker_code}
            </Text>

            <View style={sr.netBox}>
              <Text style={sr.netLabel}>Thực nhận</Text>
              <Text style={sr.netValue}>{fmt(data.net_salary)}</Text>
            </View>

            <View style={sr.divider} />
            <InfoRow label="Số công thực tế" value={`${data.days_worked} ngày (${data.hours_worked.toFixed(1)}h)`} />
            <InfoRow label="Đơn giá ngày" value={fmt(data.daily_rate)} />
            <InfoRow label="Lương gộp" value={fmt(data.gross_salary)} bold />
            <InfoRow label="Đã ứng lương" value={`- ${fmt(data.advance_paid)}`} accent="#ef4444" />
            <InfoRow label="Thực nhận" value={fmt(data.net_salary)} bold accent="#16a34a" />
          </View>

          {/* Chi tiết từng công trình */}
          {data.payrolls.length > 0 && (
            <View style={sr.card}>
              <Text style={sr.cardTitle}>Chi tiết theo công trình</Text>
              {data.payrolls.map(p => {
                const st = STATUS_MAP[p.status] ?? STATUS_MAP.draft
                return (
                  <View key={p.id} style={sr.payrollRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={sr.payrollDays}>{p.total_days} công</Text>
                      <Text style={sr.payrollGross}>{fmt(p.gross_salary)} gộp</Text>
                    </View>
                    <View>
                      <Text style={sr.payrollNet}>{fmt(p.net_salary)}</Text>
                      <View style={[sr.statusBadge, { backgroundColor: st.bg }]}>
                        <Text style={[sr.statusText, { color: st.color }]}>{st.label}</Text>
                      </View>
                    </View>
                  </View>
                )
              })}
            </View>
          )}

          {data.payrolls.length === 0 && (
            <View style={sr.emptyCard}>
              <Text style={sr.emptyText}>📊 Lương tháng này chưa được tính</Text>
              <Text style={sr.emptySubText}>Quản lý sẽ tính lương sau khi kết thúc tháng</Text>
            </View>
          )}
        </>
      ) : (
        <View style={sr.emptyCard}>
          <Text style={sr.emptyText}>Không có dữ liệu lương</Text>
        </View>
      )}

      {/* Lịch sử 6 tháng */}
      {history.length > 0 && (
        <View style={sr.card}>
          <Text style={sr.cardTitle}>Lịch sử lương (6 tháng)</Text>
          {history.map((h, i) => {
            const max = Math.max(...history.map(x => x.gross))
            const pct = max > 0 ? (h.gross / max) : 0
            return (
              <View key={i} style={sr.histRow}>
                <Text style={sr.histMonth}>{MONTH_NAMES[h.month - 1]}</Text>
                <View style={sr.histBarWrap}>
                  <View style={[sr.histBar, { width: `${pct * 100}%` }]} />
                </View>
                <Text style={sr.histAmt}>{fmt(h.net)}</Text>
              </View>
            )
          })}
        </View>
      )}
    </ScrollView>
  )
}

const sr = StyleSheet.create({
  root:        { flex: 1, backgroundColor: '#f1f5f9' },
  content:     { padding: 16, gap: 16 },
  center:      { flex: 1, alignItems: 'center', justifyContent: 'center' },
  card:        { backgroundColor: '#fff', borderRadius: 14, padding: 16 },
  cardTitle:   { fontSize: 14, fontWeight: '700', color: '#6b7280', marginBottom: 16, textTransform: 'uppercase', letterSpacing: 0.5 },
  netBox:      { backgroundColor: '#f0fdf4', borderRadius: 12, padding: 16, alignItems: 'center', marginBottom: 16 },
  netLabel:    { fontSize: 13, color: '#16a34a', fontWeight: '600', marginBottom: 4 },
  netValue:    { fontSize: 32, fontWeight: '800', color: '#166534' },
  divider:     { height: 1, backgroundColor: '#f1f5f9', marginBottom: 12 },
  row:         { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  label:       { fontSize: 14, color: '#6b7280' },
  value:       { fontSize: 14, color: '#111827' },
  bold:        { fontWeight: '700' },
  payrollRow:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  payrollDays: { fontSize: 14, fontWeight: '600', color: '#374151' },
  payrollGross:{ fontSize: 12, color: '#9ca3af', marginTop: 2 },
  payrollNet:  { fontSize: 15, fontWeight: '700', color: '#111827', textAlign: 'right' },
  statusBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 20, marginTop: 4, alignSelf: 'flex-end' },
  statusText:  { fontSize: 10, fontWeight: '700' },
  emptyCard:   { backgroundColor: '#fff', borderRadius: 14, padding: 24, alignItems: 'center', gap: 6 },
  emptyText:   { fontSize: 15, fontWeight: '600', color: '#374151' },
  emptySubText:{ fontSize: 13, color: '#9ca3af', textAlign: 'center' },
  histRow:     { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  histMonth:   { width: 60, fontSize: 12, color: '#6b7280' },
  histBarWrap: { flex: 1, height: 8, backgroundColor: '#f1f5f9', borderRadius: 4, overflow: 'hidden' },
  histBar:     { height: 8, backgroundColor: '#2563eb', borderRadius: 4 },
  histAmt:     { width: 80, fontSize: 12, fontWeight: '600', color: '#374151', textAlign: 'right' },
})
