import { useState, useEffect, useCallback } from 'react'
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  RefreshControl, Alert,
} from 'react-native'
import { router } from 'expo-router'
import { api } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import type { Task } from '@/types'

const PRIORITY_COLOR: Record<string, string> = { high: '#ef4444', normal: '#f59e0b', low: '#10b981' }
const STATUS_LABEL: Record<string, string> = {
  pending: 'Chờ làm', in_progress: 'Đang làm', done: 'Hoàn thành', cancelled: 'Huỷ',
}
const STATUS_BG: Record<string, string> = {
  pending: '#fef9c3', in_progress: '#dbeafe', done: '#dcfce7', cancelled: '#fee2e2',
}
const STATUS_TEXT: Record<string, string> = {
  pending: '#854d0e', in_progress: '#1e40af', done: '#166534', cancelled: '#991b1b',
}

function TaskCard({ task, onPress }: { task: Task; onPress: () => void }) {
  return (
    <TouchableOpacity style={s.card} onPress={onPress} activeOpacity={0.8}>
      <View style={s.cardTop}>
        <View style={[s.priorityDot, { backgroundColor: PRIORITY_COLOR[task.priority] }]} />
        <Text style={s.cardTitle} numberOfLines={2}>{task.title}</Text>
        <View style={[s.statusBadge, { backgroundColor: STATUS_BG[task.status] }]}>
          <Text style={[s.statusText, { color: STATUS_TEXT[task.status] }]}>
            {STATUS_LABEL[task.status]}
          </Text>
        </View>
      </View>

      {task.project && (
        <View style={s.projectRow}>
          <Text style={s.projectIcon}>{task.project.job_type === 'service' ? '🔧' : '🏗'}</Text>
          <Text style={s.projectCode}>{task.project.code}</Text>
          <Text style={s.projectName} numberOfLines={1}>{task.project.name}</Text>
        </View>
      )}

      {task.project?.address && (
        <Text style={s.address} numberOfLines={1}>📍 {task.project.address}</Text>
      )}

      {task.due_date && (
        <Text style={[s.due, new Date(task.due_date) < new Date() && task.status !== 'done' && s.overdue]}>
          ⏰ Deadline: {task.due_date}
        </Text>
      )}
    </TouchableOpacity>
  )
}

export default function TodayScreen() {
  const { me, logout } = useAuthStore()
  const [tasks, setTasks]       = useState<Task[]>([])
  const [loading, setLoading]   = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const loadTasks = useCallback(async () => {
    try {
      const res = await api.get('/mobile/tasks/today')
      setTasks(res.data)
    } catch {
      Alert.alert('Lỗi', 'Không thể tải danh sách công việc')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => { loadTasks() }, [loadTasks])

  const pending = tasks.filter(t => t.status === 'pending').length
  const inProgress = tasks.filter(t => t.status === 'in_progress').length

  return (
    <View style={s.root}>
      {/* Stats bar */}
      <View style={s.statsBar}>
        <View style={s.stat}>
          <Text style={s.statNum}>{tasks.length}</Text>
          <Text style={s.statLabel}>Tổng việc</Text>
        </View>
        <View style={s.statDivider} />
        <View style={s.stat}>
          <Text style={[s.statNum, { color: '#f59e0b' }]}>{pending}</Text>
          <Text style={s.statLabel}>Chờ làm</Text>
        </View>
        <View style={s.statDivider} />
        <View style={s.stat}>
          <Text style={[s.statNum, { color: '#2563eb' }]}>{inProgress}</Text>
          <Text style={s.statLabel}>Đang làm</Text>
        </View>
        <TouchableOpacity style={s.logoutBtn} onPress={() => {
          Alert.alert('Đăng xuất', 'Bạn có chắc muốn đăng xuất?', [
            { text: 'Huỷ', style: 'cancel' },
            { text: 'Đăng xuất', style: 'destructive', onPress: logout },
          ])
        }}>
          <Text style={s.logoutText}>Thoát</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={tasks}
        keyExtractor={t => t.id}
        renderItem={({ item }) => (
          <TaskCard task={item} onPress={() => router.push(`/task/${item.id}`)} />
        )}
        contentContainerStyle={s.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadTasks() }} />}
        ListHeaderComponent={
          <Text style={s.greeting}>Xin chào, {me?.full_name?.split(' ').pop()} 👋</Text>
        }
        ListEmptyComponent={
          loading ? null : (
            <View style={s.empty}>
              <Text style={s.emptyIcon}>🎉</Text>
              <Text style={s.emptyTitle}>Không có việc hôm nay</Text>
              <Text style={s.emptySub}>Bạn chưa được giao việc nào hôm nay</Text>
            </View>
          )
        }
      />
    </View>
  )
}

const s = StyleSheet.create({
  root:        { flex: 1, backgroundColor: '#f1f5f9' },
  statsBar:    { flexDirection: 'row', backgroundColor: '#1e3a5f', paddingHorizontal: 20, paddingVertical: 14, alignItems: 'center' },
  stat:        { alignItems: 'center', flex: 1 },
  statNum:     { fontSize: 22, fontWeight: '700', color: '#fff' },
  statLabel:   { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  statDivider: { width: 1, height: 32, backgroundColor: '#334155' },
  logoutBtn:   { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#334155' },
  logoutText:  { color: '#94a3b8', fontSize: 12, fontWeight: '600' },
  list:        { padding: 16, gap: 12 },
  greeting:    { fontSize: 16, fontWeight: '600', color: '#374151', marginBottom: 4 },
  card:        { backgroundColor: '#fff', borderRadius: 14, padding: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 },
  cardTop:     { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
  priorityDot: { width: 10, height: 10, borderRadius: 5, marginTop: 3, flexShrink: 0 },
  cardTitle:   { flex: 1, fontSize: 15, fontWeight: '600', color: '#111827', lineHeight: 22 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20, flexShrink: 0 },
  statusText:  { fontSize: 11, fontWeight: '700' },
  projectRow:  { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  projectIcon: { fontSize: 13 },
  projectCode: { fontSize: 12, fontWeight: '700', color: '#6b7280', fontFamily: 'monospace' },
  projectName: { fontSize: 12, color: '#6b7280', flex: 1 },
  address:     { fontSize: 12, color: '#6b7280', marginBottom: 4 },
  due:         { fontSize: 12, color: '#6b7280' },
  overdue:     { color: '#ef4444', fontWeight: '600' },
  empty:       { alignItems: 'center', paddingVertical: 60 },
  emptyIcon:   { fontSize: 48, marginBottom: 12 },
  emptyTitle:  { fontSize: 18, fontWeight: '700', color: '#374151', marginBottom: 6 },
  emptySub:    { fontSize: 14, color: '#9ca3af', textAlign: 'center' },
})
