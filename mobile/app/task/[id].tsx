import { useState, useEffect } from 'react'
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator,
} from 'react-native'
import { useLocalSearchParams, router } from 'expo-router'
import { api } from '@/services/api'
import type { Task } from '@/types'

const STATUS_OPTS = [
  { value: 'pending',     label: 'Chờ làm',    bg: '#fef9c3', text: '#854d0e' },
  { value: 'in_progress', label: 'Đang làm',   bg: '#dbeafe', text: '#1e40af' },
  { value: 'done',        label: 'Hoàn thành', bg: '#dcfce7', text: '#166534' },
  { value: 'cancelled',   label: 'Huỷ',        bg: '#fee2e2', text: '#991b1b' },
]
const PRIORITY = { low: { label: '🟢 Thấp', color: '#16a34a' }, normal: { label: '🟡 Bình thường', color: '#d97706' }, high: { label: '🔴 Cao', color: '#dc2626' } }

export default function TaskDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const [task, setTask]         = useState<Task & { assignees?: any[] } | null>(null)
  const [loading, setLoading]   = useState(true)
  const [updating, setUpdating] = useState(false)

  useEffect(() => {
    api.get(`/tasks/${id}`).then(r => setTask(r.data)).finally(() => setLoading(false))
  }, [id])

  async function updateStatus(newStatus: string) {
    if (!task) return
    setUpdating(true)
    try {
      await api.patch(`/mobile/tasks/${id}/status?new_status=${newStatus}`)
      setTask(t => t ? { ...t, status: newStatus as any } : t)
    } catch {
      Alert.alert('Lỗi', 'Không thể cập nhật trạng thái')
    } finally {
      setUpdating(false)
    }
  }

  if (loading) return (
    <View style={ds.center}><ActivityIndicator size="large" color="#2563eb" /></View>
  )
  if (!task) return (
    <View style={ds.center}><Text style={{ color: '#9ca3af' }}>Không tìm thấy công việc</Text></View>
  )

  const currentStatus = STATUS_OPTS.find(s => s.value === task.status)
  const priority = PRIORITY[task.priority as keyof typeof PRIORITY]

  return (
    <ScrollView style={ds.root} contentContainerStyle={ds.content}>
      {/* Header */}
      <TouchableOpacity style={ds.backBtn} onPress={() => router.back()}>
        <Text style={ds.backText}>← Quay lại</Text>
      </TouchableOpacity>

      <View style={ds.headerCard}>
        <View style={ds.statusRow}>
          {currentStatus && (
            <View style={[ds.statusBadge, { backgroundColor: currentStatus.bg }]}>
              <Text style={[ds.statusText, { color: currentStatus.text }]}>{currentStatus.label}</Text>
            </View>
          )}
          <Text style={[ds.priority, { color: priority.color }]}>{priority.label}</Text>
        </View>
        <Text style={ds.title}>{task.title}</Text>
        {task.description && <Text style={ds.desc}>{task.description}</Text>}
      </View>

      {/* Project info */}
      {task.project && (
        <View style={ds.section}>
          <Text style={ds.sectionTitle}>Công trình / Dịch vụ</Text>
          <View style={ds.infoRow}>
            <Text style={ds.infoLabel}>Mã</Text>
            <Text style={[ds.infoVal, { fontFamily: 'monospace', fontWeight: '700' }]}>{task.project.code}</Text>
          </View>
          <View style={ds.infoRow}>
            <Text style={ds.infoLabel}>Tên</Text>
            <Text style={ds.infoVal}>{task.project.name}</Text>
          </View>
          {task.project.address && (
            <View style={ds.infoRow}>
              <Text style={ds.infoLabel}>Địa chỉ</Text>
              <Text style={ds.infoVal}>📍 {task.project.address}</Text>
            </View>
          )}
        </View>
      )}

      {/* Deadline */}
      {task.due_date && (
        <View style={ds.section}>
          <Text style={ds.sectionTitle}>Deadline</Text>
          <Text style={[ds.infoVal, new Date(task.due_date) < new Date() && task.status !== 'done' && { color: '#ef4444', fontWeight: '700' }]}>
            ⏰ {task.due_date}
          </Text>
        </View>
      )}

      {/* Notes */}
      {task.notes && (
        <View style={ds.section}>
          <Text style={ds.sectionTitle}>Ghi chú</Text>
          <Text style={ds.notes}>{task.notes}</Text>
        </View>
      )}

      {/* Assignees */}
      {(task as any).assignees?.length > 0 && (
        <View style={ds.section}>
          <Text style={ds.sectionTitle}>Nhóm thực hiện</Text>
          {(task as any).assignees.map((a: any) => (
            <View key={a.worker_id} style={ds.assigneeRow}>
              <View style={[ds.roleIcon, { backgroundColor: a.role === 'leader' ? '#fef9c3' : '#f1f5f9' }]}>
                <Text>{a.role === 'leader' ? '👑' : '👤'}</Text>
              </View>
              <View>
                <Text style={ds.assigneeName}>{a.worker_name}</Text>
                <Text style={ds.assigneeCode}>{a.worker_code} · {a.role === 'leader' ? 'Trưởng nhóm' : 'Thành viên'}</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* Update status */}
      <View style={ds.section}>
        <Text style={ds.sectionTitle}>Cập nhật tiến độ</Text>
        <View style={ds.statusGrid}>
          {STATUS_OPTS.filter(s => s.value !== 'cancelled').map(s => (
            <TouchableOpacity
              key={s.value}
              style={[ds.statusBtn, task.status === s.value && { borderWidth: 2, borderColor: s.text }]}
              onPress={() => updateStatus(s.value)}
              disabled={updating || task.status === s.value}
            >
              <View style={[ds.statusBtnInner, { backgroundColor: s.bg }]}>
                <Text style={[ds.statusBtnText, { color: s.text }]}>{s.label}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
        {updating && <ActivityIndicator size="small" color="#2563eb" style={{ marginTop: 8 }} />}
      </View>
    </ScrollView>
  )
}

const ds = StyleSheet.create({
  root:          { flex: 1, backgroundColor: '#f1f5f9' },
  content:       { padding: 16, gap: 12, paddingBottom: 40 },
  center:        { flex: 1, alignItems: 'center', justifyContent: 'center' },
  backBtn:       { paddingVertical: 4 },
  backText:      { fontSize: 15, color: '#2563eb', fontWeight: '600' },
  headerCard:    { backgroundColor: '#fff', borderRadius: 14, padding: 16, gap: 10 },
  statusRow:     { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusBadge:   { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusText:    { fontSize: 12, fontWeight: '700' },
  priority:      { fontSize: 13, fontWeight: '600' },
  title:         { fontSize: 18, fontWeight: '700', color: '#111827', lineHeight: 26 },
  desc:          { fontSize: 14, color: '#6b7280', lineHeight: 22 },
  section:       { backgroundColor: '#fff', borderRadius: 14, padding: 14, gap: 10 },
  sectionTitle:  { fontSize: 12, fontWeight: '700', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: 0.5 },
  infoRow:       { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  infoLabel:     { width: 64, fontSize: 13, color: '#9ca3af', fontWeight: '600' },
  infoVal:       { flex: 1, fontSize: 14, color: '#111827' },
  notes:         { fontSize: 14, color: '#374151', lineHeight: 22, backgroundColor: '#f8fafc', borderRadius: 8, padding: 10 },
  assigneeRow:   { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  roleIcon:      { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  assigneeName:  { fontSize: 14, fontWeight: '600', color: '#111827' },
  assigneeCode:  { fontSize: 12, color: '#9ca3af' },
  statusGrid:    { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statusBtn:     { flex: 1, minWidth: '45%', borderRadius: 10, overflow: 'hidden', borderWidth: 0, borderColor: 'transparent' },
  statusBtnInner:{ paddingVertical: 12, alignItems: 'center', borderRadius: 10 },
  statusBtnText: { fontSize: 13, fontWeight: '700' },
})
