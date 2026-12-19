'use client';
import { usePrefs } from '@/ui/components/Preferences';

import { useState, type FormEvent } from 'react';
import { Button, Input, Modal } from '../../components/ui';
import { useAuth } from './AuthContext';
import { apiClient, apiErrorMessage } from '../../lib/apiClient';

/**
 * Change-password dialog, reachable from the layout for both roles.
 * Calls POST /api/auth/change-password { currentPassword, newPassword }.
 */
export function ChangePasswordModal({ onClose }: { onClose: () => void }) {
  const { t } = usePrefs();
  const { logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    setBusy(true);
    try {
      await apiClient.post('/api/auth/change-password', { currentPassword, newPassword });
      setDone(true);
      await logout();
      window.location.replace('/login');
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <Modal title={t('Change password')} onClose={onClose}>
        <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">
          {t('Password changed. Use the new password next time you sign in.')}{' '}
        </p>
        <Button className="mt-4 w-full" onClick={onClose}>
          {t('Done')}{' '}
        </Button>
      </Modal>
    );
  }

  return (
    <Modal title={t('Change password')} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <Input
          label="Current password"
          type="password"
          autoComplete="current-password"
          required
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
        />
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          required
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
        <Input
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
          >
            {t(error)}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={busy}>
          {t(busy ? 'Changing…' : 'Change password')}
        </Button>
      </form>
    </Modal>
  );
}
