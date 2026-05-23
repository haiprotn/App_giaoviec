import { useState, useEffect } from 'react'
import {
  View, Text, FlatList, StyleSheet, ActivityIndicator, RefreshControl,
} from 'react-native'
import { api, fmt } from '@/services/api'

interface PaymentRecord {
  id: string
  invoice_id: string
  amount: number
  method: string
  payment_date: string
  created_at: string
}

const METHOD_LABEL: Record<string, string> = { cash: '💵 Tiền mặt', bank: '🏦 Chuyển khoản', momo: '📱 MoMo' }

export default function PaymentScreen() {
  const [payrolls, setPayrolls]     = useState<any[]>([])
  const [loading, setLoading]       = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  async function load() {
    try {
      const res = await api.get('/mobile/salary/current')
      setPayrolls(res.data.payrolls ?? [])
    } catch {} finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => { load() }, [])

  const totalNet  = payrolls.reduce((s: number, p: any) => s + (p.net_salary ?? 0), 0)
  const totalPaid = payrolls.filter((p: any) => p.status === 'paid').reduce((s: number, p: any) => s + (p.net_salary ?? 0), 0)
  const pending   = totalNet - totalPaid

  const STATUS_MAP: Record<string, { label: string; bg: string; text: string }> = {
    draft:     { label: 'Chưa xác nhận', bg: '#f3f4f6', text: '#6b7280' },
    confirmed: { label: 'Đã xác nhận',  bg: '#dbeafe', text: '#1d4ed8' },
    paid:      { label: 'Đã nhận',       bg: '#dcfce7', text: '#166534' },
  }

  if (loading) return (
    <View style={ps.center}><ActivityIndicator size="large" color="#2563eb" /></View>
  )

  return (
    <FlatList
      data={payrolls}
      keyExtractor={(_: any, i: number) => String(i)}
      contentContainerStyle={ps.content}
      style={ps.root}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load() }} />}
      ListHeaderComponent={
        <View style={ps.summary}>
          <Text style={ps.summaryTitle}>Tổng hợp tháng này</Text>
          <View style={ps.summaryGrid}>
            <View style={ps.summaryItem}>
              <Text style={ps.summaryVal}>{fmt(totalNet)}</Text>
              <Text style={ps.summaryLbl}>Tổng lương</Text>
            </View>
            <View style={ps.summaryDivider} />
            <View style={ps.summaryItem}>
              <Text style={[ps.summaryVal, { color: '#16a34a' }]}>{fmt(totalPaid)}</Text>
              <Text style={ps.summaryLbl}>Đã nhận</Text>
            </View>
            <View style={ps.summaryDivider} />
            <View style={ps.summaryItem}>
              <Text style={[ps.summaryVal, { color: pending > 0 ? '#f59e0b' : '#16a34a' }]}>{fmt(pending)}</Text>
              <Text style={ps.summaryLbl}>Chờ nhận</Text>
            </View>
          </View>
        </View>
      }
      renderItem={({ item }: { item: any }) => {
        const st = STATUS_MAP[item.status] ?? STATUS_MAP.draft
        return (
          <View style={ps.card}>
            <View style={ps.cardTop}>
              <Text style={ps.cardDays}>{item.total_days} công</Text>
              <View style={[ps.badge, { backgroundColor: st.bg }]}>
                <Text style={[ps.badgeText, { color: st.text }]}>{st.label}</Text>
              </View>
            </View>
            <View style={ps.cardBottom}>
              <View>
                <Text style={ps.cardLbl}>Lương gộp</Text>
                <Text style={ps.cardGross}>{fmt(item.gross_salary)}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={ps.cardLbl}>Thực nhận</Text>
                <Text style={ps.cardNet}>{fmt(item.net_salary)}</Text>
              </View>
            </View>
          </View>
        )
      }}
      ListEmptyComponent={
        <View style={ps.empty}>
          <Text style={ps.emptyIcon}>💰</Text>
          <Text style={ps.emptyTitle}>Chưa có bảng lương</Text>
          <Text style={ps.emptySub}>Quản lý sẽ tính lương sau khi tháng kết thúc</Text>
        </View>
      }
    />
  )
}

const ps = StyleSheet.create({
  root:          { flex: 1, backgroundColor: '#f1f5f9' },
  content:       { padding: 16, gap: 12 },
  center:        { flex: 1, alignItems: 'center', justifyContent: 'center' },
  summary:       { backgroundColor: '#1e3a5f', borderRadius: 16, padding: 20, marginBottom: 4 },
  summaryTitle:  { fontSize: 13, color: '#94a3b8', fontWeight: '600', marginBottom: 16, textTransform: 'uppercase', letterSpacing: 0.5 },
  summaryGrid:   { flexDirection: 'row', alignItems: 'center' },
  summaryItem:   { flex: 1, alignItems: 'center' },
  summaryVal:    { fontSize: 16, fontWeight: '800', color: '#fff' },
  summaryLbl:    { fontSize: 11, color: '#94a3b8', marginTop: 4 },
  summaryDivider:{ width: 1, height: 32, backgroundColor: '#334155' },
  card:          { backgroundColor: '#fff', borderRadius: 12, padding: 14, gap: 10 },
  cardTop:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardDays:      { fontSize: 14, fontWeight: '700', color: '#374151' },
  badge:         { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  badgeText:     { fontSize: 11, fontWeight: '700' },
  cardBottom:    { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingTop: 10 },
  cardLbl:       { fontSize: 11, color: '#9ca3af', marginBottom: 2 },
  cardGross:     { fontSize: 14, color: '#374151', fontWeight: '600' },
  cardNet:       { fontSize: 16, color: '#16a34a', fontWeight: '800' },
  empty:         { paddingVertical: 60, alignItems: 'center', gap: 8 },
  emptyIcon:     { fontSize: 48 },
  emptyTitle:    { fontSize: 18, fontWeight: '700', color: '#374151' },
  emptySub:      { fontSize: 13, color: '#9ca3af', textAlign: 'center' },
})
