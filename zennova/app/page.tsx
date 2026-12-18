'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { Spinner } from '../ui/components/ui'
import { useAuth } from '../ui/features/auth/AuthContext'

export default function RootPage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  useEffect(() => {
    if (!loading) router.replace(!user ? '/login' : user.role === 'Admin' ? '/admin' : user.role === 'Display' ? '/admin/qr-screen' : '/home')
  }, [loading, user, router])
  return <Spinner />
}
