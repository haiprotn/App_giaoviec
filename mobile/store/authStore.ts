import { create } from 'zustand'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { api } from '@/services/api'
import type { Me } from '@/types'

interface AuthState {
  me: Me | null
  token: string | null
  isLoading: boolean
  login: (phone: string, password: string) => Promise<void>
  logout: () => Promise<void>
  loadFromStorage: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  me: null,
  token: null,
  isLoading: true,

  loadFromStorage: async () => {
    try {
      const token = await AsyncStorage.getItem('access_token')
      if (token) {
        const res = await api.get('/mobile/me')
        set({ me: res.data, token, isLoading: false })
      } else {
        set({ isLoading: false })
      }
    } catch {
      await AsyncStorage.multiRemove(['access_token', 'refresh_token'])
      set({ me: null, token: null, isLoading: false })
    }
  },

  login: async (phone, password) => {
    const res = await api.post('/mobile/login', { phone, password })
    const { access_token, refresh_token } = res.data
    await AsyncStorage.multiSet([
      ['access_token', access_token],
      ['refresh_token', refresh_token],
    ])
    const me = await api.get('/mobile/me')
    set({ me: me.data, token: access_token })
  },

  logout: async () => {
    await AsyncStorage.multiRemove(['access_token', 'refresh_token'])
    set({ me: null, token: null })
  },
}))
