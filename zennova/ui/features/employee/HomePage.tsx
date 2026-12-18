'use client'

import { lazy, Suspense, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Card, Spinner, StatusPill } from '../../components/ui'
import { IconQr } from '../../components/ui/icons'
import { apiErrorMessage } from '../../lib/apiClient'
import { formatTime, todayMonth } from '../../lib/format'
import { attendanceApi } from '../attendance/api'
import { useAuth } from '../auth/AuthContext'

// Lazy: the camera scanner library is large and only needed on scan.
const ScannerModal = lazy(() =>
  import('./ScannerModal').then((m) => ({ default: m.ScannerModal })))

export function HomePage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [scannerOpen, setScannerOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const month = todayMonth()
  const mine = useQuery({
    queryKey: ['attendance', 'me', month],
    queryFn: () => attendanceApi.mine(month),
  })
  const todayKey = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Yangon' })
  const today = mine.data?.find((r) => r.workDate === todayKey)

  const scan = useMutation({
    mutationFn: (token: string) => attendanceApi.scan(token),
    onSuccess: (result) => {
      setMessage(result.message)
      setError('')
      queryClient.invalidateQueries({ queryKey: ['attendance'] })
    },
    onError: (err) => {
      // Keep the scanner open: the error shows inside it and the employee
      // can immediately rescan the fresh rotating code.
      setError(apiErrorMessage(err))
      setMessage('')
    },
  })

  const nextAction = !today ? 'Check In' : today.checkOutUtc ? null : 'Check Out'

  return (
    <>
      <header className="mb-5">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          Hello, {user?.fullName.split(' ')[0]}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {user?.position} · {user?.departmentName ?? ''}
        </p>
      </header>

      <Card className="mx-auto max-w-md text-center">
        <p className="text-sm font-semibold uppercase tracking-wide text-slate-400">Today</p>
        {today ? (
          <div className="mt-3 space-y-2">
            <StatusPill status={today.status} />
            <p className="text-slate-600">
              In <strong className="text-slate-900">{formatTime(today.checkInUtc)}</strong>
              {' · '}Out <strong className="text-slate-900">{formatTime(today.checkOutUtc)}</strong>
            </p>
          </div>
        ) : (
          <p className="mt-3 text-slate-600">You have not checked in yet.</p>
        )}

        {message && (
          <p className="mt-4 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
            {error}
          </p>
        )}

        {nextAction ? (
          <Button variant="accent" className="mt-6 w-full py-4 text-base"
            onClick={() => { setError(''); setMessage(''); setScannerOpen(true) }}>
            <IconQr size={22} /> Scan QR to {nextAction}
          </Button>
        ) : (
          <p className="mt-6 rounded-xl bg-slate-50 px-3 py-3 text-sm font-semibold text-slate-600">
            Done for today. See you tomorrow!
          </p>
        )}
      </Card>

      {scannerOpen && (
        <Suspense fallback={<Spinner />}>
        <ScannerModal
          busy={scan.isPending}
          error={error}
          success={message}
          onClose={() => { setScannerOpen(false); setMessage('') }}
          onToken={(token) => { setError(''); scan.mutate(token) }}
        />
        </Suspense>
      )}
    </>
  )
}

