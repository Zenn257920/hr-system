'use client';
import { usePrefs } from '@/ui/components/Preferences';

import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Button, Input, Modal } from '../../components/ui';

export function ScannerModal({
  busy,
  error,
  success,
  onClose,
  onToken,
}: {
  busy: boolean;
  error: string;
  success: string;
  onClose: () => void;
  onToken: (token: string) => void;
}) {
  const { t } = usePrefs();
  const [manualToken, setManualToken] = useState('');
  const [cameraError, setCameraError] = useState('');
  const [detected, setDetected] = useState(false);
  const handledRef = useRef(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  // A failed scan (e.g. the 30-second token expired while aiming) must not
  // dead-end the modal: show the error here and re-arm the scanner so the
  // fresh QR on the office screen can be scanned straight away.
  useEffect(() => {
    if (error) {
      handledRef.current = false;
      setDetected(false);
      try {
        scannerRef.current?.resume();
      } catch {
        /* not paused */
      }
    }
  }, [error]);

  useEffect(() => {
    let closed = false;
    const scanner = new Html5Qrcode('qr-reader');
    scannerRef.current = scanner;
    scanner
      .start(
        { facingMode: 'environment' },
        {
          fps: 10,
          // Scan most of the frame: a fixed 240px box is easy to miss with
          // a dense token QR shown on another phone screen.
          qrbox: (viewfinderWidth, viewfinderHeight) => {
            const size = Math.floor(Math.min(viewfinderWidth, viewfinderHeight) * 0.8);
            return { width: size, height: size };
          },
        },
        (decoded) => {
          if (closed || handledRef.current) return;
          handledRef.current = true;
          setDetected(true);
          // Submit immediately: scanner.stop() can hang on some phones,
          // which would swallow the token and look like "nothing happens".
          onToken(decoded.trim());
          // Pause instead of stop: stop() tears down DOM React owns and
          // unmounting the modal afterwards white-screens the app.
          try {
            scanner.pause(true);
          } catch {
            /* already paused */
          }
        },
        () => undefined,
      )
      .then(() => {
        if (closed) return scanner.stop();
      })
      .catch(() =>
        setCameraError(
          'Camera is not available. Allow camera access, check HTTPS, or request a correction.',
        ),
      );
    return () => {
      closed = true;
      if (scanner.isScanning) void scanner.stop().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Modal title={t('Scan office QR')} onClose={onClose}>
      <div className="relative overflow-hidden rounded-2xl bg-slate-900">
        <div id="qr-reader" className="min-h-72 [&_video]:w-full" />
        {/* Corner brackets show where to aim the code. */}
        <div aria-hidden className="pointer-events-none absolute inset-10">
          <span className="absolute left-0 top-0 h-10 w-10 rounded-tl-2xl border-l-4 border-t-4 border-white" />
          <span className="absolute right-0 top-0 h-10 w-10 rounded-tr-2xl border-r-4 border-t-4 border-white" />
          <span className="absolute bottom-0 left-0 h-10 w-10 rounded-bl-2xl border-b-4 border-l-4 border-white" />
          <span className="absolute bottom-0 right-0 h-10 w-10 rounded-br-2xl border-b-4 border-r-4 border-white" />
        </div>
      </div>
      {cameraError && (
        <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium text-amber-700">
          {t(cameraError)}
        </p>
      )}
      {success && (
        <div className="mt-3 space-y-3">
          <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">
            {t(success)}
          </p>
          <Button
            type="button"
            className="w-full"
            onClick={() => {
              scannerRef.current
                ?.stop()
                .catch(() => undefined)
                .finally(onClose);
            }}
          >
            {t('Done')}{' '}
          </Button>
        </div>
      )}
      {detected && !error && !success && (
        <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">
          {t('QR detected — checking…')}{' '}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
        >
          {t(error)} {t('Scan the fresh code on the office screen to try again.')}{' '}
        </p>
      )}
      {process.env.NODE_ENV === 'development' && (
        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (manualToken.trim()) onToken(manualToken.trim());
          }}
        >
          <Input
            label="Or paste token (testing)"
            value={manualToken}
            onChange={(e) => setManualToken(e.target.value)}
            placeholder={t('Token from /api/qr/current')}
          />
          <Button type="submit" className="w-full" disabled={busy || !manualToken.trim()}>
            {t(busy ? 'Checking…' : 'Submit token')}
          </Button>
        </form>
      )}
    </Modal>
  );
}
