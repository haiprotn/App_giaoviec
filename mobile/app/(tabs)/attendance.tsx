import { useState, useEffect, useRef } from 'react'
import {
  View, Text, TouchableOpacity, StyleSheet, Alert,
  ActivityIndicator, ScrollView, Platform,
} from 'react-native'
import { api } from '@/services/api'
import { getCurrentLocation } from '@/utils/gps'
import type { AttendanceRecord } from '@/types'

type Phase = 'idle' | 'checking-in' | 'checked-in' | 'checking-out' | 'done'

export default function AttendanceScreen() {
  const [projects, setProjects]             = useState<{ id: string; code: string; name: string }[]>([])
  const [selectedProject, setSelectedProject] = useState('')
  const [phase, setPhase]                   = useState<Phase>('idle')
  const [currentAtt, setCurrentAtt]         = useState<AttendanceRecord | null>(null)
  const [elapsed, setElapsed]               = useState(0)
  const [history, setHistory]               = useState<AttendanceRecord[]>([])
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    api.get('/projects', { params: { status: 'active' } }).then(r => setProjects(r.data))
    loadHistory()
  }, [])

  useEffect(() => {
    if (phase === 'checked-in') {
      timer.current = setInterval(() => setElapsed(e => e + 1), 1000)
    } else {
      if (timer.current) clearInterval(timer.current)
    }
    return () => { if (timer.current) clearInterval(timer.current) }
  }, [phase])

  async function loadHistory() {
    try {
      const res = await api.get('/attendance', {
        params: { work_date: new Date().toISOString().split('T')[0] },
      })
      setHistory(res.data)
    } catch {}
  }

  async function checkin() {
    if (!selectedProject) { Alert.alert('Lỗi', 'Vui lòng chọn công trình'); return }
    setPhase('checking-in')
    try {
      const loc = await getCurrentLocation()
      const res = await api.post('/attendance/checkin', {
        project_id: selectedProject,
        lat: loc.lat,
        lng: loc.lng,
      })
      setCurrentAtt(res.data)
      setElapsed(0)
      setPhase('checked-in')
    } catch (err: any) {
      setPhase('idle')
      Alert.alert('Không thể chấm công', err?.response?.data?.detail ?? err.message)
    }
  }

  async function checkout() {
    if (!currentAtt) return
    setPhase('checking-out')
    try {
      const loc = await getCurrentLocation()
      await api.post('/attendance/checkout', {
        attendance_id: currentAtt.id,
        lat: loc.lat,
        lng: loc.lng,
      })
      setPhase('done')
      setCurrentAtt(null)
      loadHistory()
    } catch (err: any) {
      setPhase('checked-in')
      Alert.alert('Lỗi', err?.response?.data?.detail ?? err.message)
    }
  }

  const fmtElapsed = (s: number) => {
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60
    return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`
  }

  return (
    <ScrollView style={s.root} contentContainerStyle={s.content}>
      {/* Chọn công trình */}
      {phase === 'idle' && (
        <View style={s.section}>
          <Text style={s.sectionTitle}>Chọn công trình / dịch vụ</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.projectScroll}>
            {projects.map(p => (
              <TouchableOpacity
                key={p.id}
                style={[s.projectChip, selectedProject === p.id && s.projectChipSelected]}
                onPress={() => setSelectedProject(p.id)}
              >
                <Text style={[s.projectChipCode, selectedProject === p.id && s.projectChipCodeSel]}>
                  {p.code}
                </Text>
                <Text style={[s.projectChipName, selectedProject === p.id && s.projectChipNameSel]}
                  numberOfLines={1}>
                  {p.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Nút chấm công */}
      <View style={s.actionArea}>
        {phase === 'idle' && (
          <>
            <Text style={s.actionHint}>Nhấn nút để bắt đầu ca làm việc</Text>
            <TouchableOpacity style={[s.bigBtn, s.btnCheckin]} onPress={checkin}>
              <Text style={s.bigBtnIcon}>▶</Text>
              <Text style={s.bigBtnText}>Bắt đầu ca</Text>
              <Text style={s.bigBtnSub}>Sẽ lấy vị trí GPS của bạn</Text>
            </TouchableOpacity>
          </>
        )}

        {phase === 'checking-in' && (
          <View style={s.loadingArea}>
            <ActivityIndicator size="large" color="#2563eb" />
            <Text style={s.loadingText}>Đang lấy vị trí GPS...</Text>
          </View>
        )}

        {phase === 'checked-in' && (
          <View style={s.timerArea}>
            <Text style={s.timerLabel}>Thời gian làm việc</Text>
            <Text style={s.timer}>{fmtElapsed(elapsed)}</Text>
            <TouchableOpacity style={[s.bigBtn, s.btnCheckout]} onPress={checkout}>
              <Text style={s.bigBtnIcon}>⏹</Text>
              <Text style={s.bigBtnText}>Kết thúc ca</Text>
              <Text style={s.bigBtnSub}>Ghi nhận giờ làm</Text>
            </TouchableOpacity>
          </View>
        )}

        {phase === 'checking-out' && (
          <View style={s.loadingArea}>
            <ActivityIndicator size="large" color="#ef4444" />
            <Text style={s.loadingText}>Đang ghi nhận...</Text>
          </View>
        )}

        {phase === 'done' && (
          <View style={s.doneArea}>
            <Text style={s.doneIcon}>✅</Text>
            <Text style={s.doneTitle}>Hoàn thành ca làm</Text>
            <Text style={s.doneSub}>Giờ làm đã được ghi nhận</Text>
            <TouchableOpacity style={s.resetBtn} onPress={() => { setPhase('idle'); setSelectedProject('') }}>
              <Text style={s.resetBtnText}>Chấm công ca khác</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Lịch sử hôm nay */}
      {history.length > 0 && (
        <View style={s.section}>
          <Text style={s.sectionTitle}>Hôm nay ({history.length} ca)</Text>
          {history.map(att => (
            <View key={att.id} style={s.historyRow}>
              <View style={[s.historyDot, { backgroundColor: att.checkin_time ? '#10b981' : '#94a3b8' }]} />
              <View style={{ flex: 1 }}>
                <Text style={s.historyTime}>
                  {att.checkin_time?.slice(0, 5) ?? '--:--'} → {att.checkout_time?.slice(0, 5) ?? 'Chưa kết thúc'}
                </Text>
                <Text style={s.historyHours}>{Number(att.hours).toFixed(1)} giờ</Text>
              </View>
              <View style={[s.shiftBadge, { backgroundColor: att.status === 'present' ? '#dcfce7' : '#fee2e2' }]}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: att.status === 'present' ? '#166534' : '#991b1b' }}>
                  {att.status === 'present' ? 'Có mặt' : att.status === 'absent' ? 'Vắng' : 'Nghỉ phép'}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  )
}

const s = StyleSheet.create({
  root:              { flex: 1, backgroundColor: '#f1f5f9' },
  content:           { padding: 16, gap: 16 },
  section:           { backgroundColor: '#fff', borderRadius: 14, padding: 16 },
  sectionTitle:      { fontSize: 14, fontWeight: '700', color: '#374151', marginBottom: 12 },
  projectScroll:     { marginHorizontal: -4 },
  projectChip:       { marginHorizontal: 4, padding: 10, borderRadius: 10, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e5e7eb', minWidth: 120 },
  projectChipSelected:{ backgroundColor: '#eff6ff', borderColor: '#2563eb' },
  projectChipCode:   { fontSize: 11, fontWeight: '700', color: '#6b7280', fontFamily: 'monospace' },
  projectChipCodeSel:{ color: '#1d4ed8' },
  projectChipName:   { fontSize: 12, color: '#374151', marginTop: 2 },
  projectChipNameSel:{ color: '#1d4ed8' },
  actionArea:        { backgroundColor: '#fff', borderRadius: 14, padding: 24, alignItems: 'center', minHeight: 200, justifyContent: 'center' },
  actionHint:        { fontSize: 13, color: '#9ca3af', marginBottom: 20, textAlign: 'center' },
  bigBtn:            { width: '100%', borderRadius: 16, paddingVertical: 20, alignItems: 'center', gap: 4 },
  btnCheckin:        { backgroundColor: '#2563eb' },
  btnCheckout:       { backgroundColor: '#ef4444', marginTop: 16 },
  bigBtnIcon:        { fontSize: 24, color: '#fff', marginBottom: 4 },
  bigBtnText:        { fontSize: 20, fontWeight: '700', color: '#fff' },
  bigBtnSub:         { fontSize: 12, color: 'rgba(255,255,255,0.7)' },
  loadingArea:       { alignItems: 'center', gap: 16 },
  loadingText:       { fontSize: 14, color: '#6b7280' },
  timerArea:         { alignItems: 'center', width: '100%' },
  timerLabel:        { fontSize: 13, color: '#9ca3af', marginBottom: 8 },
  timer:             { fontSize: 48, fontWeight: '700', color: '#1e3a5f', fontVariant: ['tabular-nums'], marginBottom: 20 },
  doneArea:          { alignItems: 'center', gap: 8 },
  doneIcon:          { fontSize: 56, marginBottom: 4 },
  doneTitle:         { fontSize: 20, fontWeight: '700', color: '#166534' },
  doneSub:           { fontSize: 14, color: '#6b7280' },
  resetBtn:          { marginTop: 16, backgroundColor: '#f1f5f9', borderRadius: 10, paddingVertical: 12, paddingHorizontal: 24 },
  resetBtnText:      { fontSize: 14, fontWeight: '600', color: '#374151' },
  historyRow:        { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  historyDot:        { width: 10, height: 10, borderRadius: 5 },
  historyTime:       { fontSize: 14, fontWeight: '600', color: '#111827' },
  historyHours:      { fontSize: 12, color: '#6b7280', marginTop: 2 },
  shiftBadge:        { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
})
