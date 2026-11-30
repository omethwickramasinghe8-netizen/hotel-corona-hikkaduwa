import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from '../lib/api'
import type { User } from '../lib/types'

interface AdminAuthContextValue {
  admin: User | null
  loading: boolean
  requestOtp: (phone: string) => Promise<OtpRequestResult>
  verifyOtp: (phone: string, code: string) => Promise<void>
  logout: () => Promise<void>
  refresh: () => Promise<void>
}

interface OtpRequestResult {
  message: string
  expiresIn: number
  mode: 'live' | 'dry-run'
  previewCode?: string
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null)

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = async () => {
    try {
      const result = await api<{ admin: User | null }>('/api/admin/me')
      setAdmin(result.admin)
    } catch {
      setAdmin(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  const value = useMemo<AdminAuthContextValue>(() => ({
    admin,
    loading,
    refresh,
    requestOtp: (phone) => api<OtpRequestResult>('/api/admin/otp/request', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    }),
    verifyOtp: async (phone, code) => {
      const result = await api<{ admin: User }>('/api/admin/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ phone, code }),
      })
      setAdmin(result.admin)
    },
    logout: async () => {
      await api('/api/admin/logout', { method: 'POST' })
      setAdmin(null)
    },
  }), [admin, loading])

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>
}

export const useAdminAuth = () => {
  const context = useContext(AdminAuthContext)
  if (!context) throw new Error('useAdminAuth must be used inside AdminAuthProvider')
  return context
}
