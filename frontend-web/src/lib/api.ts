import axios from 'axios'

const BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1'

export const api = axios.create({
  baseURL: BASE,
  timeout: 10_000,
})

api.interceptors.request.use((config) => {
  const token = typeof window !== 'undefined' ? localStorage.getItem('access_token') : null
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (r) => r,
  async (err) => {
    const url = err.config?.url ?? ''
    const status = err.response?.status

    // Chỉ redirect về login nếu 401 xảy ra NGOÀI trang login
    if (status === 401 && !url.includes('/auth/login')) {
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
      window.location.href = '/login'
      return Promise.reject(err)
    }

    // Hiển thị lỗi server cho người dùng (5xx hoặc lỗi mạng)
    if (!err.response) {
      // Lỗi mạng / timeout / backend chưa khởi động
      if (typeof window !== 'undefined' && !url.includes('/auth/')) {
        alert('Không kết nối được máy chủ. Vui lòng kiểm tra backend đang chạy.')
      }
    } else if (status >= 500) {
      if (typeof window !== 'undefined') {
        const detail = err.response.data?.detail ?? 'Lỗi máy chủ'
        alert(`Lỗi hệ thống: ${detail}`)
      }
    }

    return Promise.reject(err)
  }
)

export const fmt = (n: number) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(n)

export const fmtNum = (n: number) =>
  new Intl.NumberFormat('vi-VN').format(n)
