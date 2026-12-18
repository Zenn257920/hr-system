'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Card, Input } from '../../components/ui';
import { Switches } from '../../components/Preferences';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { apiClient, apiErrorMessage } from '../../lib/apiClient';
import { useAuth } from './AuthContext';

export function LoginPage() {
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
      router.replace(user.role === 'Admin' ? '/admin' : '/home');
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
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
          <Switches />
          <form onSubmit={onSubmit} className="space-y-4">
            {notice && <p role="status">{notice}</p>}
            {mode !== 'reset' && (
              <Input
                label="Email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.local"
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
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy
                ? 'Please wait…'
                : mode === 'reset'
                  ? 'Reset password'
                  : mode === 'forgot'
                    ? 'Request reset link'
                    : 'Sign in'}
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
            {mode === 'login' ? 'Forgot password?' : 'Back to sign in'}
          </button>
        </Card>
      </div>
    </main>
  );
}
