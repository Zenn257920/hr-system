'use client';
import { usePrefs } from '@/ui/components/Preferences';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { digits } from '../../lib/format';
import { QRCodeSVG } from 'qrcode.react';
import { Button, Input, Modal } from '../../components/ui';
import { useRouter } from 'next/navigation';
import { apiClient, apiErrorMessage } from '../../lib/apiClient';
import { useAuth } from '../auth/AuthContext';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { attendanceApi } from '../attendance/api';

/**
 * Office screen: stays logged in as Admin and shows a QR that rotates every
 * 30 seconds. The token is signed by the server, so screenshots expire fast.
 */
export function QrScreenPage() {
  const { t, my } = usePrefs();
  const [now, setNow] = useState(() => new Date());
  const [copied, setCopied] = useState(false);
  const [locked, setLocked] = useState(true);
  const [exitOpen, setExitOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [exitError, setExitError] = useState('');
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const { user, logout } = useAuth();
  async function exitKiosk() {
    if (!user || busy) return;
    setBusy(true);
    setExitError('');
    try {
      if (user.role === 'Display') {
        // Display accounts never unlock into admin: verify an admin email+password is not
        // collected here; exiting simply signs the kiosk out.
        await logout();
        router.replace('/login');
        return;
      }
      await apiClient.post('/api/auth/login', { email: user.email, password });
      setLocked(false);
      setExitOpen(false);
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      router.replace('/admin');
    } catch (e) {
      setExitError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const { data, isError, refetch } = useQuery({
    queryKey: ['qr', 'current'],
    queryFn: attendanceApi.currentQr,
    refetchInterval: (q) => Math.max(3, (q.state.data?.expiresInSeconds ?? 10) - 2) * 1000,
  });

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Refetch as soon as the current token expires instead of waiting for the poll.
  const secondsLeft = data
    ? Math.max(0, Math.ceil((new Date(data.expiresAtUtc).getTime() - now.getTime()) / 1000))
    : 0;
  useEffect(() => {
    if (data && secondsLeft === 0) refetch();
  }, [data, secondsLeft, refetch]);

  const clock = now.toLocaleTimeString(my ? 'en-GB' : 'en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'Asia/Yangon',
  });
  const progress = data ? (secondsLeft / data.expiresInSeconds) * 100 : 0;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-navy px-4 py-10 text-center text-white">
      <div className="mb-4 flex flex-wrap justify-center gap-2">
        <Button
          variant="ghost"
          onClick={(e) => {
            setLocked(true);
            e.currentTarget
              .closest('main')
              ?.requestFullscreen?.()
              .catch(() => {});
          }}
        >
          {t('Kiosk mode · fullscreen')}{' '}
        </Button>
        <Button variant="ghost" onClick={() => setExitOpen(true)}>
          {t('Exit kiosk')}
        </Button>
      </div>
      <p className="mb-2 max-w-md text-xs text-blue-200">
        {t(
          'Display only — no employee data or admin actions on this screen. Exiting requires the admin password.',
        )}
      </p>
      {exitOpen && (
        <Modal title={t('Exit kiosk mode')} onClose={() => setExitOpen(false)}>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              exitKiosk();
            }}
          >
            {user?.role !== 'Display' && (
              <Input
                label="Admin password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
            {exitError && (
              <p role="alert" className="rounded-[9px] bg-red-50 px-3 py-2 text-sm text-red-700">
                {t(exitError)}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={busy}>
              {t(
                busy
                  ? 'Checking…'
                  : user?.role === 'Display'
                    ? 'Sign out kiosk'
                    : 'Unlock and exit',
              )}
            </Button>
          </form>
        </Modal>
      )}
      <BrandLogo size={56} />
      <p className="mt-3 text-sm font-semibold uppercase tracking-widest text-blue-300">
        {t('Office check-in')}{' '}
      </p>
      <p className="mt-2 text-3xl sm:text-5xl font-extrabold tabular-nums">
        {my ? digits(clock) : clock}
      </p>
      <p className="mt-1 text-sm text-blue-200">{t('Scan with your phone to check in or out')}</p>

      <div className="mt-8 rounded-3xl bg-white p-5 shadow-2xl">
        {data && secondsLeft > 0 ? (
          <QRCodeSVG
            value={data.token}
            size={340}
            level="L"
            marginSize={2}
            style={{ width: 'min(65vw, 340px)', height: 'auto' }}
          />
        ) : (
          <div className="flex h-[260px] w-[65vw] max-w-[260px] items-center justify-center text-sm font-medium text-slate-500">
            {t(isError ? 'Could not load QR code.' : 'Loading QR code…')}
          </div>
        )}
      </div>

      <div
        className="relative mt-6 h-24 w-24"
        role="timer"
        aria-label={t('New code in {n}s').replace('{n}', String(secondsLeft))}
      >
        <svg width="96" height="96" viewBox="0 0 96 96">
          <circle
            cx="48"
            cy="48"
            r="40"
            fill="none"
            stroke="rgba(255,255,255,.15)"
            strokeWidth="8"
          />
          <circle
            cx="48"
            cy="48"
            r="40"
            fill="none"
            stroke="#60a5fa"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${(progress / 100) * 251.3} 251.3`}
            transform="rotate(-90 48 48)"
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-2xl font-bold tabular-nums">
          {secondsLeft}s
        </span>
      </div>
      <p className="mt-2 text-sm text-blue-200">
        {t(isError ? 'Connection problem — retrying' : 'Connected · code refreshes automatically')}
      </p>
      <div className="mt-4 w-full max-w-xs">
        <div className="h-2 overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-1000 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="mt-2 text-sm text-blue-200" aria-live="polite">
          {data ? t('New code in {n}s').replace('{n}', String(secondsLeft)) : 'Waiting for server…'}
        </p>
      </div>

      {isError && (
        <Button variant="accent" className="mt-4" onClick={() => refetch()}>
          {t('Try again')}{' '}
        </Button>
      )}

      {/* Dev-only helper: on one laptop there is no second camera to scan
          this screen, so copy the token and paste it in the employee
          scanner's testing field instead. Never shown in production. */}
      {process.env.NODE_ENV === 'development' && !locked && data && (
        <Button
          variant="ghost"
          className="mt-4"
          onClick={async () => {
            await navigator.clipboard.writeText(data.token);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {t(copied ? 'Token copied — use before expiry' : 'Copy token (testing)')}
        </Button>
      )}
    </main>
  );
}
