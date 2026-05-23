import { useState, useEffect } from 'react'
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  Modal, TextInput, Alert, ActivityIndicator,
} from 'react-native'
import { api, fmt } from '@/services/api'
import type { Material } from '@/types'

export default function MaterialsScreen() {
  const [materials, setMaterials]     = useState<Material[]>([])
  const [projects, setProjects]       = useState<{ id: string; code: string; name: string }[]>([])
  const [loading, setLoading]         = useState(true)
  const [search, setSearch]           = useState('')
  const [modalOpen, setModalOpen]     = useState(false)
  const [selected, setSelected]       = useState<Material | null>(null)
  const [projectId, setProjectId]     = useState('')
  const [qty, setQty]                 = useState('')
  const [note, setNote]               = useState('')
  const [submitting, setSubmitting]   = useState(false)

  useEffect(() => {
    Promise.all([
      api.get('/materials', { params: { is_active: true } }),
      api.get('/projects', { params: { status: 'active' } }),
    ]).then(([mats, projs]) => {
      setMaterials(mats.data)
      setProjects(projs.data)
    }).finally(() => setLoading(false))
  }, [])

  async function logUsage() {
    if (!selected || !projectId || !qty || Number(qty) <= 0) {
      Alert.alert('Lỗi', 'Vui lòng điền đầy đủ thông tin')
      return
    }
    setSubmitting(true)
    try {
      await api.post(`/mobile/materials/use?material_id=${selected.id}&project_id=${projectId}&qty=${qty}${note ? `&note=${encodeURIComponent(note)}` : ''}`)
      Alert.alert('Thành công', 'Đã ghi nhận vật tư sử dụng (chờ quản lý duyệt)')
      setModalOpen(false)
      setQty('')
      setNote('')
    } catch (err: any) {
      Alert.alert('Lỗi', err?.response?.data?.detail ?? 'Không thể ghi vật tư')
    } finally {
      setSubmitting(false)
    }
  }

  const filtered = materials.filter(m =>
    m.name.toLowerCase().includes(search.toLowerCase()) ||
    m.code.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <View style={ms.root}>
      <View style={ms.searchBar}>
        <TextInput
          style={ms.searchInput}
          placeholder="🔍 Tìm vật tư..."
          value={search}
          onChangeText={setSearch}
          clearButtonMode="while-editing"
        />
      </View>

      {loading ? (
        <View style={ms.center}><ActivityIndicator size="large" color="#2563eb" /></View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={m => m.id}
          contentContainerStyle={ms.list}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={ms.card}
              onPress={() => { setSelected(item); setModalOpen(true) }}
              activeOpacity={0.8}
            >
              <View style={ms.cardLeft}>
                <Text style={ms.code}>{item.code}</Text>
                <Text style={ms.name}>{item.name}</Text>
                {item.category && <Text style={ms.cat}>{item.category}</Text>}
              </View>
              <View style={ms.cardRight}>
                <Text style={[ms.stock, item.stock_qty <= item.min_stock && item.min_stock > 0 && ms.stockLow]}>
                  {item.stock_qty} {item.unit}
                </Text>
                <Text style={ms.price}>{fmt(item.unit_price)}/{item.unit}</Text>
                <TouchableOpacity style={ms.useBtn} onPress={() => { setSelected(item); setModalOpen(true) }}>
                  <Text style={ms.useBtnText}>Ghi dùng</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={ms.empty}>
              <Text style={ms.emptyText}>Không tìm thấy vật tư</Text>
            </View>
          }
        />
      )}

      {/* Modal nhập số lượng */}
      <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <View style={ms.overlay}>
          <View style={ms.modal}>
            <Text style={ms.modalTitle}>Ghi vật tư sử dụng</Text>
            {selected && (
              <View style={ms.selectedInfo}>
                <Text style={ms.selectedCode}>{selected.code}</Text>
                <Text style={ms.selectedName}>{selected.name}</Text>
                <Text style={ms.selectedStock}>Tồn kho: {selected.stock_qty} {selected.unit}</Text>
              </View>
            )}

            <Text style={ms.inputLabel}>Công trình *</Text>
            <View style={ms.pickerWrap}>
              {projects.map(p => (
                <TouchableOpacity
                  key={p.id}
                  style={[ms.projectChip, projectId === p.id && ms.projectChipSel]}
                  onPress={() => setProjectId(p.id)}
                >
                  <Text style={[ms.chipText, projectId === p.id && ms.chipTextSel]} numberOfLines={1}>
                    {p.code}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={ms.inputLabel}>Số lượng ({selected?.unit}) *</Text>
            <TextInput
              style={ms.input}
              value={qty}
              onChangeText={setQty}
              keyboardType="numeric"
              placeholder="0"
            />

            <Text style={ms.inputLabel}>Ghi chú</Text>
            <TextInput
              style={[ms.input, { height: 60 }]}
              value={note}
              onChangeText={setNote}
              placeholder="VD: Dùng cho móng tầng 1"
              multiline
            />

            <View style={ms.modalBtns}>
              <TouchableOpacity style={ms.cancelBtn} onPress={() => setModalOpen(false)}>
                <Text style={ms.cancelText}>Huỷ</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[ms.confirmBtn, submitting && { opacity: 0.6 }]}
                onPress={logUsage} disabled={submitting}>
                {submitting
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={ms.confirmText}>Xác nhận</Text>
                }
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  )
}

const ms = StyleSheet.create({
  root:           { flex: 1, backgroundColor: '#f1f5f9' },
  searchBar:      { padding: 12, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  searchInput:    { backgroundColor: '#f9fafb', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, borderWidth: 1, borderColor: '#e5e7eb' },
  center:         { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list:           { padding: 12, gap: 8 },
  card:           { backgroundColor: '#fff', borderRadius: 12, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardLeft:       { flex: 1 },
  code:           { fontSize: 11, fontWeight: '700', color: '#6b7280', fontFamily: 'monospace' },
  name:           { fontSize: 14, fontWeight: '600', color: '#111827', marginTop: 2 },
  cat:            { fontSize: 11, color: '#9ca3af', marginTop: 2 },
  cardRight:      { alignItems: 'flex-end', gap: 4 },
  stock:          { fontSize: 15, fontWeight: '700', color: '#16a34a' },
  stockLow:       { color: '#ef4444' },
  price:          { fontSize: 11, color: '#6b7280' },
  useBtn:         { backgroundColor: '#eff6ff', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, marginTop: 4 },
  useBtnText:     { fontSize: 12, fontWeight: '600', color: '#2563eb' },
  empty:          { padding: 40, alignItems: 'center' },
  emptyText:      { color: '#9ca3af', fontSize: 15 },
  overlay:        { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modal:          { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, gap: 12 },
  modalTitle:     { fontSize: 18, fontWeight: '700', color: '#111827', textAlign: 'center' },
  selectedInfo:   { backgroundColor: '#f8fafc', borderRadius: 10, padding: 12, gap: 2 },
  selectedCode:   { fontSize: 11, fontWeight: '700', color: '#6b7280', fontFamily: 'monospace' },
  selectedName:   { fontSize: 15, fontWeight: '600', color: '#111827' },
  selectedStock:  { fontSize: 12, color: '#6b7280' },
  inputLabel:     { fontSize: 13, fontWeight: '600', color: '#374151' },
  input:          { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: '#111827' },
  pickerWrap:     { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  projectChip:    { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e5e7eb' },
  projectChipSel: { backgroundColor: '#eff6ff', borderColor: '#2563eb' },
  chipText:       { fontSize: 12, fontWeight: '600', color: '#6b7280' },
  chipTextSel:    { color: '#2563eb' },
  modalBtns:      { flexDirection: 'row', gap: 12, marginTop: 8 },
  cancelBtn:      { flex: 1, backgroundColor: '#f1f5f9', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  cancelText:     { fontSize: 15, fontWeight: '600', color: '#6b7280' },
  confirmBtn:     { flex: 2, backgroundColor: '#2563eb', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  confirmText:    { fontSize: 15, fontWeight: '700', color: '#fff' },
})
