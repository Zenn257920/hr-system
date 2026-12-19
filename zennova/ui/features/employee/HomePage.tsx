'use client';
import { usePrefs } from '@/ui/components/Preferences';

import { lazy, Suspense, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, Spinner, StatusPill } from '../../components/ui';
import { IconQr } from '../../components/ui/icons';
import { apiClient, apiErrorMessage } from '../../lib/apiClient';
import { formatDate, formatTime } from '../../lib/format';
import { attendanceApi } from '../attendance/api';
import { useAuth } from '../auth/AuthContext';

// Lazy: the camera scanner library is large and only needed on scan.
const ScannerModal = lazy(() =>
  import('./ScannerModal').then((m) => ({ default: m.ScannerModal })),
);

export function HomePage() {
  const { t, my } = usePrefs();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const rules = useQuery({
    queryKey: ['rules'],
    queryFn: () => apiClient.get<{ gps: boolean }>('/api/settings').then((r) => r.data),
  });
  const [coords, locate] = useState<{ lat: number; lng: number }>();
  function begin() {
    setError('');
    setMessage('');
    if (!rules.data?.gps) {
      setScannerOpen(true);
      return;
    }
    const unavailable = () =>
      setError('Location unavailable. Enable location or request an attendance correction.');
    if (!navigator.geolocation) return unavailable();
    navigator.geolocation.getCurrentPosition(
      (p) => {
        locate({ lat: p.coords.latitude, lng: p.coords.longitude });
        setScannerOpen(true);
      },
      unavailable,
      { timeout: 10000, enableHighAccuracy: true },
    );
  }

  const mine = useQuery({
    queryKey: ['attendance', 'current'],
    queryFn: attendanceApi.current,
    refetchInterval: 30000,
  });
  const today = mine.data;

  const scan = useMutation({
    mutationFn: (token: string) => attendanceApi.scan(token, coords),
    onSuccess: (result) => {
      setMessage(result.message);
      setError('');
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
    },
    onError: (err) => {
      // Keep the scanner open: the error shows inside it and the employee
      // can immediately rescan the fresh rotating code.
      setError(apiErrorMessage(err));
      setMessage('');
    },
  });

  const nextAction = !today?.checkInUtc ? 'Check In' : today.checkOutUtc ? null : 'Check Out';

  return (
    <>
      <header className="mb-5">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          {t('Hello')}, {user?.fullName}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {user?.position} · {user?.departmentName ?? ''}
        </p>
      </header>

      <Card className="mx-auto max-w-md text-center">
        <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          {t('Current shift')} · {today?.workDate && formatDate(today.workDate, my)}
        </p>
        {today ? (
          <div className="mt-3 space-y-2">
            <StatusPill status={today.status} />
            <p className="text-slate-600">
              {t('In')}{' '}
              <strong className="text-slate-900">{formatTime(today.checkInUtc, my)}</strong>
              {' · '}
              {t('Out')}{' '}
              <strong className="text-slate-900">{formatTime(today.checkOutUtc, my)}</strong>
            </p>
          </div>
        ) : (
          <p className="mt-3 text-slate-600">
            {t(
              mine.isLoading
                ? 'Loading current shift…'
                : mine.error
                  ? 'Could not load attendance.'
                  : 'No scheduled shift today.',
            )}
          </p>
        )}

        {message && (
          <p className="mt-4 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">
            {t(message)}
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
          >
            {t(error)}
          </p>
        )}

        {rules.error && <p role="alert">{t('Unable to load office settings.')}</p>}
        {nextAction ? (
          <Button
            variant="accent"
            className="mt-6 w-full py-4 text-base"
            disabled={!rules.data || !today || today.status === 'OnLeave' || scan.isPending}
            onClick={begin}
          >
            <IconQr size={22} /> {t(rules.data?.gps ? 'Share location & scan' : 'Scan QR')} ·
            {t(nextAction)}
          </Button>
        ) : (
          <p className="mt-6 rounded-xl bg-slate-50 px-3 py-3 text-sm font-semibold text-slate-600">
            {t('Done for today. See you tomorrow!')}{' '}
          </p>
        )}
      </Card>

      {scannerOpen && (
        <Suspense fallback={<Spinner />}>
          <ScannerModal
            busy={scan.isPending}
            error={error}
            success={message}
            onClose={() => {
              setScannerOpen(false);
              setMessage('');
            }}
            onToken={(token) => {
              setError('');
              scan.mutate(token);
            }}
          />
        </Suspense>
      )}
    </>
  );
}
