'use client'

import { useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { AppLayout } from './components/layout/AppLayout'
import { Spinner } from './components/ui'
import { useAuth } from './features/auth/AuthContext'
import type { Role } from './types'

/** Role guard + app shell: sends each role to its own home when it wanders. */
export function RequireRole({ role, children, bare = false }: { role: Role | Role[]; children: ReactNode; bare?: boolean }) {
  const { user, loading } = useAuth()
  const router = useRouter()
  useEffect(() => {
    if (loading) return
    if (!user) router.replace('/login')
    else if (!(Array.isArray(role) ? role : [role]).includes(user.role)) router.replace(user.role === 'Admin' ? '/admin' : user.role === 'Display' ? '/admin/qr-screen' : '/home')
  }, [loading, user, role, router])
  if (loading || !user || !(Array.isArray(role) ? role : [role]).includes(user.role)) return <Spinner />
  return bare ? <>{children}</> : <AppLayout>{children}</AppLayout>
}
