'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Button, Card, Input } from '../../components/ui'
import { BrandLogo } from '../../components/ui/BrandLogo'
import { apiErrorMessage } from '../../lib/apiClient'
import { useAuth } from './AuthContext'

export function LoginPage() {
  const { login } = useAuth()
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const user = await login(email.trim(), password)
      router.replace(user.role === 'Admin' ? '/admin' : '/home')
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-navy px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center text-white">
          <span className="mb-3 flex justify-center">
            <BrandLogo size={72} />
          </span>
          <h1 className="text-3xl font-extrabold">HR Attendance</h1>
          <p className="mt-1 text-sm text-blue-200">QR check-in for your whole team</p>
          <p className="mt-1 text-xs font-semibold tracking-wide text-blue-300">by Zennova</p>
        </div>
        <Card>
          <form onSubmit={onSubmit} className="space-y-4">
            <Input label="Email" type="email" autoComplete="email" required
              value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.local" />
            <Input label="Password" type="password" autoComplete="current-password" required
              value={password} onChange={(e) => setPassword(e.target.value)} />
            {error && (
              <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
          {/* Demo credentials exist only in local development seeds. */}
          {process.env.NODE_ENV === 'development' && (
            <div className="mt-5 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">
              <p className="font-semibold text-slate-600">Demo accounts (local dev only)</p>
              <p>Admin — admin@company.local / Admin123!</p>
              <p>Employee — aung@company.local / Employee123!</p>
            </div>
          )}
        </Card>
      </div>
    </main>
  )
}
