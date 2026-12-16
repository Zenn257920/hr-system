'use client'

import { useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { AppLayout } from './components/layout/AppLayout'
import { Spinner } from './components/ui'
import { useAuth } from './features/auth/AuthContext'
import type { Role } from './types'

/** Role guard + app shell: sends each role to its own home when it wanders. */
export function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { user, loading } = useAuth()
  const router = useRouter()
  useEffect(() => {
    if (loading) return
    if (!user) router.replace('/login')
    else if (user.role !== role) router.replace(user.role === 'Admin' ? '/admin' : '/home')
  }, [loading, user, role, router])
  if (loading || !user || user.role !== role) return <Spinner />
  return <AppLayout>{children}</AppLayout>
}
