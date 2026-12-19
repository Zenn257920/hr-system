'use client';

import { useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { usePrefs } from '../../components/Preferences';
import { Button, Card } from '../../components/ui';
import { IconGlobe, IconLock, IconLogout, IconMoon, IconSun } from '../../components/ui/icons';
import { formatDate, initials } from '../../lib/format';
import { useAuth } from '../auth/AuthContext';
import { ChangePasswordModal } from '../auth/ChangePasswordModal';

/**
 * Own-account detail page (/profile) for Admin and Employee.
 * Account actions that used to sit in the sidebar / mobile menu
 * (change password, sign out) live here; language and theme can
 * also be switched here. Display (kiosk) keeps its own exit flow.
 */
export function ProfilePage() {
  const { t, dark, my, change } = usePrefs();
  const { user, logout } = useAuth();
  const router = useRouter();
  const [changingPassword, setChangingPassword] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  if (!user) return null;

  async function signOut() {
    if (document.querySelector('[data-unsaved=true]') && !confirm(t('Discard unsaved changes?')))
      return;
    setSigningOut(true);
    await logout();
    router.replace('/login');
  }

  const details: { label: string; value: string }[] = [
    { label: 'Full name', value: user.fullName },
    { label: 'Email', value: user.email },
    { label: 'Role', value: t(user.role) },
    ...(user.position ? [{ label: 'Position', value: user.position }] : []),
    ...(user.departmentName ? [{ label: 'Department', value: user.departmentName }] : []),
    ...(user.joined ? [{ label: 'Joining date', value: formatDate(user.joined, my) }] : []),
  ];

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{t('Profile')}</h1>

      <Card className="flex items-center gap-4">
        <span
          aria-hidden
          className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-blue-50 text-2xl font-bold text-primary"
        >
          {initials(user.fullName)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-lg font-bold text-slate-900">{user.fullName}</p>
          <p className="truncate text-sm text-slate-500">{user.email}</p>
          <span className="mt-2 inline-flex items-center rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-primary ring-1 ring-blue-100">
            {t(user.role)}
          </span>
        </div>
      </Card>

      <Card>
        <h2 className="mb-1 font-semibold text-slate-900">{t('Account')}</h2>
        <dl>
          {details.map((row) => (
            <div
              key={row.label}
              className="flex items-baseline justify-between gap-4 border-b border-slate-100 py-2.5 last:border-b-0"
            >
              <dt className="shrink-0 text-sm text-slate-500">{t(row.label)}</dt>
              <dd className="min-w-0 truncate text-right text-sm font-medium text-slate-800">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card>
        <h2 className="mb-1 font-semibold text-slate-900">{t('Preferences')}</h2>
        <PreferenceRow
          icon={<IconGlobe size={18} />}
          label={t('Language')}
          options={[
            { label: 'English', active: !my, onSelect: () => my && change('lang') },
            { label: 'မြန်မာ', active: my, onSelect: () => !my && change('lang') },
          ]}
        />
        <PreferenceRow
          icon={dark ? <IconMoon size={18} /> : <IconSun size={18} />}
          label={t('Appearance')}
          options={[
            { label: t('Light'), active: !dark, onSelect: () => dark && change('theme') },
            { label: t('Dark'), active: dark, onSelect: () => !dark && change('theme') },
          ]}
        />
      </Card>

      <Card className="p-2 sm:p-2">
        <button
          type="button"
          onClick={() => setChangingPassword(true)}
          className="flex min-h-12 w-full items-center gap-3 rounded-[9px] px-3 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          <IconLock />
          {t('Change password')}
        </button>
      </Card>

      <Button
        variant="danger"
        className="w-full"
        onClick={signOut}
        disabled={signingOut}
        aria-label={t('Sign out')}
      >
        <IconLogout size={18} />
        {t('Sign out')}
      </Button>

      {changingPassword && <ChangePasswordModal onClose={() => setChangingPassword(false)} />}
    </div>
  );
}

function PreferenceRow({
  icon,
  label,
  options,
}: {
  icon: ReactNode;
  label: string;
  options: { label: string; active: boolean; onSelect: () => void }[];
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 py-2.5 last:border-b-0">
      <span className="flex items-center gap-3 text-sm font-medium text-slate-800">
        <span className="text-slate-500">{icon}</span>
        {label}
      </span>
      <div className="flex rounded-full bg-slate-100 p-1" role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.label}
            type="button"
            aria-pressed={option.active}
            onClick={option.onSelect}
            className={`min-h-9 rounded-full px-3.5 text-sm font-semibold transition ${
              option.active
                ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
