import { useState } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native'
import { router } from 'expo-router'
import { useAuthStore } from '@/store/authStore'

export default function LoginScreen() {
  const { login } = useAuthStore()
  const [phone, setPhone]       = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading]   = useState(false)

  async function handleLogin() {
    if (!phone.trim() || !password.trim()) {
      Alert.alert('Lỗi', 'Vui lòng nhập số điện thoại và mật khẩu')
      return
    }
    setLoading(true)
    try {
      await login(phone.trim(), password)
      router.replace('/(tabs)')
    } catch {
      Alert.alert('Đăng nhập thất bại', 'Số điện thoại hoặc mật khẩu không đúng')
    } finally {
      setLoading(false)
    }
  }

  return (
    <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        {/* Header */}
        <View style={s.header}>
          <View style={s.iconBox}>
            <Text style={s.iconText}>🏗</Text>
          </View>
          <Text style={s.title}>BuildManager</Text>
          <Text style={s.subtitle}>Quản lý công trình & dịch vụ</Text>
        </View>

        {/* Form */}
        <View style={s.card}>
          <Text style={s.label}>Số điện thoại</Text>
          <TextInput
            style={s.input}
            value={phone}
            onChangeText={setPhone}
            placeholder="0909000000"
            keyboardType="phone-pad"
            autoComplete="tel"
            returnKeyType="next"
          />

          <Text style={[s.label, { marginTop: 16 }]}>Mật khẩu</Text>
          <TextInput
            style={s.input}
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={handleLogin}
          />

          <TouchableOpacity style={[s.btn, loading && s.btnDisabled]} onPress={handleLogin} disabled={loading}>
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={s.btnText}>Đăng nhập</Text>
            }
          </TouchableOpacity>
        </View>

        <Text style={s.version}>BuildManager v1.0 · Mobile</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const s = StyleSheet.create({
  root:     { flex: 1, backgroundColor: '#1e3a5f' },
  scroll:   { flexGrow: 1, justifyContent: 'center', padding: 24 },
  header:   { alignItems: 'center', marginBottom: 32 },
  iconBox:  { width: 72, height: 72, borderRadius: 20, backgroundColor: '#2563eb', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  iconText: { fontSize: 36 },
  title:    { fontSize: 28, fontWeight: '700', color: '#fff', marginBottom: 4 },
  subtitle: { fontSize: 14, color: '#94a3b8' },
  card:     { backgroundColor: '#fff', borderRadius: 16, padding: 24 },
  label:    { fontSize: 14, fontWeight: '600', color: '#374151', marginBottom: 6 },
  input:    { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: '#111827', backgroundColor: '#f9fafb' },
  btn:      { marginTop: 24, backgroundColor: '#2563eb', borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  btnDisabled: { opacity: 0.6 },
  btnText:  { color: '#fff', fontSize: 16, fontWeight: '700' },
  version:  { textAlign: 'center', color: '#64748b', fontSize: 12, marginTop: 24 },
})
