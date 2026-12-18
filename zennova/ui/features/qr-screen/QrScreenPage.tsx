'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { Button } from '../../components/ui';
import { attendanceApi } from '../attendance/api';

/**
 * Office screen: stays logged in as Admin and shows a QR that rotates every
 * 30 seconds. The token is signed by the server, so screenshots expire fast.
 */
export function QrScreenPage() {
  const [now, setNow] = useState(() => new Date());
  const [copied, setCopied] = useState(false);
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

  const clock = now.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    timeZone: process.env.NEXT_PUBLIC_TIMEZONE || 'Asia/Yangon',
  });
  const progress = data ? (secondsLeft / data.expiresInSeconds) * 100 : 0;

  return (
    <main className="flex min-h-[calc(100dvh-10rem)] flex-col items-center justify-center rounded-3xl bg-navy px-4 py-10 text-center text-white lg:min-h-[calc(100dvh-4rem)]">
      <Button
        variant="ghost"
        className="mb-4"
        onClick={(e) =>
          document.fullscreenElement
            ? document.exitFullscreen()
            : e.currentTarget.parentElement?.requestFullscreen?.()
        }
      >
        Toggle fullscreen
      </Button>
      <p className="text-sm font-semibold uppercase tracking-widest text-blue-300">
        Office check-in
      </p>
      <p className="mt-2 text-3xl sm:text-5xl font-extrabold tabular-nums">{clock}</p>
      <p className="mt-1 text-sm text-blue-200">Scan with your phone to check in or out</p>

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
          <div className="flex h-[260px] w-[260px] items-center justify-center text-sm font-medium text-slate-500">
            {isError ? 'Could not load QR code.' : 'Loading QR code…'}
          </div>
        )}
      </div>

      <div className="mt-6 w-full max-w-xs">
        <div className="h-2 overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-1000 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="mt-2 text-sm text-blue-200" aria-live="polite">
          {data ? `New code in ${secondsLeft}s` : 'Waiting for server…'}
        </p>
      </div>

      {isError && (
        <Button variant="accent" className="mt-4" onClick={() => refetch()}>
          Try again
        </Button>
      )}

      {/* Dev-only helper: on one laptop there is no second camera to scan
          this screen, so copy the token and paste it in the employee
          scanner's testing field instead. Never shown in production. */}
      {process.env.NODE_ENV === 'development' && data && (
        <Button
          variant="ghost"
          className="mt-4"
          onClick={async () => {
            await navigator.clipboard.writeText(data.token);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? 'Token copied — use before expiry' : 'Copy token (testing)'}
        </Button>
      )}
    </main>
  );
}
