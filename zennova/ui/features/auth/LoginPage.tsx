'use client';
import { usePrefs } from '@/ui/components/Preferences';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Switches } from '../../components/Preferences';
import { Button, Card, Input } from '../../components/ui';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { apiClient, apiErrorMessage } from '../../lib/apiClient';
import { useAuth } from './AuthContext';

export function LoginPage() {
  const { t } = usePrefs();
  const { login } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState('login');
  const [token, saveToken] = useState('');
  const [notice, say] = useState('');
  useEffect(() => {
    if (location.hash.startsWith('#reset=')) {
      saveToken(location.hash.slice(7));
      setMode('reset');
      history.replaceState(null, '', '/login');
    }
  }, []);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(location.search).has('expired'))
      setError('Session expired. Please sign in again.');
  }, []);
  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      if (mode !== 'login') {
        await apiClient.post(
          '/api/auth/recovery',
          mode === 'reset' ? { token, newPassword: password } : { email },
        );
        say(
          mode === 'reset'
            ? 'Password updated. Sign in again.'
            : 'If eligible, check your email for a link. Contact HR if no message arrives.',
        );
        setPassword('');
        setMode('login');
        return;
      }
      const user = await login(email.trim(), password);
      router.replace(
        user.role === 'Admin' ? '/admin' : user.role === 'Display' ? '/admin/qr-screen' : '/home',
      );
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section
        className="relative hidden overflow-hidden bg-navy p-12 text-white lg:flex lg:flex-col lg:justify-between"
        aria-hidden
      >
        <div className="flex items-center gap-3">
          <BrandLogo size={48} />
          <strong>Zennova HR</strong>
        </div>
        <div>
          <div className="mb-8 grid w-56 grid-cols-3 gap-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <span
                key={i}
                className={`h-16 rounded-[14px] ${i % 3 ? 'bg-white/10' : 'bg-primary'}`}
              />
            ))}
          </div>
          <h2 className="max-w-md text-4xl font-semibold leading-tight">
            {t('Attendance, leave and reports in one calm workspace.')}
          </h2>
          <p className="mt-4 max-w-md text-slate-300">
            {t('QR check-in for your whole team, with clear daily records.')}
          </p>
        </div>
        <p className="text-sm text-slate-400">{t('by Zennova')}</p>
      </section>
      <section className="flex items-center justify-center bg-surface px-4 py-10">
        <div className="w-full max-w-md">
          <div className="mb-6 text-center lg:text-left">
            <span className="mb-3 flex justify-center">
              <BrandLogo size={72} />
            </span>
            <div className="mb-4 flex justify-end">
              <Switches />
            </div>
            <h1 className="text-3xl font-extrabold">{t('HR Attendance')}</h1>
            <p className="mt-1 text-sm text-slate-500">{t('QR check-in for your whole team')}</p>
            <p className="mt-1 text-xs font-semibold tracking-wide text-primary">
              {t('by Zennova')}
            </p>
          </div>
          <Card>
            <form onSubmit={onSubmit} className="space-y-4">
              {notice && <p role="status">{t(notice)}</p>}
              {mode !== 'reset' && (
                <Input
                  label="Email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('you@company.local')}
                />
              )}
              {mode !== 'forgot' && (
                <Input
                  label={mode === 'reset' ? 'New password' : 'Password'}
                  type="password"
                  minLength={mode === 'reset' ? 8 : undefined}
                  autoComplete={mode === 'reset' ? 'new-password' : 'current-password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              )}
              {error && (
                <p
                  role="alert"
                  className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
                >
                  {t(error)}
                </p>
              )}
              <Button type="submit" className="w-full" disabled={busy}>
                {t(
                  busy
                    ? 'Please wait…'
                    : mode === 'reset'
                      ? 'Reset password'
                      : mode === 'forgot'
                        ? 'Request reset link'
                        : 'Sign in',
                )}
              </Button>
            </form>
            <button
              className="mt-2 min-h-11 text-sm font-semibold text-primary"
              disabled={busy}
              onClick={() => {
                setMode(mode === 'login' ? 'forgot' : 'login');
                setPassword('');
                say('');
                setError('');
              }}
            >
              {t(mode === 'login' ? 'Forgot password?' : 'Back to sign in')}
            </button>
          </Card>
        </div>
      </section>
    </main>
  );
}
