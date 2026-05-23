'use client'
import { createContext, useContext, useState, useEffect } from 'react'
import { api } from './api'
import { User } from './types'

interface UserCtx {
  user: User | null
  loading: boolean
  refetch: () => void
}

const UserContext = createContext<UserCtx>({ user: null, loading: true, refetch: () => {} })

export function UserProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser]     = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchUser = () => {
    api.get('/auth/me')
      .then(r => setUser(r.data))
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchUser() }, [])

  return (
    <UserContext.Provider value={{ user, loading, refetch: fetchUser }}>
      {children}
    </UserContext.Provider>
  )
}

export const useUser = () => useContext(UserContext)
