import axios from 'axios'
import AsyncStorage from '@react-native-async-storage/async-storage'

// const BASE_URL = 'http://10.0.2.2:8000/api/v1' // Android emulator
const BASE_URL = 'http://192.168.1.254:8000/api/v1' // Real device — IP máy tính trong mạng LAN

export const api = axios.create({ baseURL: BASE_URL, timeout: 15000 })

api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('access_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  r => r,
  async err => {
    if (err.response?.status === 401) {
      await AsyncStorage.multiRemove(['access_token', 'refresh_token'])
    }
    return Promise.reject(err)
  }
)

export const fmt = (n: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(n)
