'use client';

import { useState, type ReactNode } from 'react';
import { Switches, usePrefs } from '../Preferences';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '../../features/auth/AuthContext';
import { ChangePasswordModal } from '../../features/auth/ChangePasswordModal';
import { Avatar } from '../ui';
import { BrandLogo } from '../ui/BrandLogo';
import {
  IconCalendar,
  IconChart,
  IconClock,
  IconDashboard,
  IconHome,
  IconLock,
  IconLogout,
  IconQr,
  IconUsers,
} from '../ui/icons';

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
}

const ADMIN_NAV: NavItem[] = [
  { to: '/admin', label: 'Dashboard', icon: <IconDashboard /> },
  { to: '/admin/attendance', label: 'Attendance', icon: <IconClock /> },
  { to: '/admin/employees', label: 'Employees', icon: <IconUsers /> },
  { to: '/admin/leave', label: 'Leave', icon: <IconCalendar /> },
  { to: '/admin/reports', label: 'Reports', icon: <IconChart /> },
  { to: '/admin/settings', label: 'Settings', icon: <IconLock /> },
  { to: '/admin/qr-screen', label: 'QR', icon: <IconQr /> },
];

const EMPLOYEE_NAV: NavItem[] = [
  { to: '/home', label: 'Home', icon: <IconHome /> },
  { to: '/my-attendance', label: 'Attendance', icon: <IconClock /> },
  { to: '/my-leave', label: 'Leave', icon: <IconCalendar /> },
];

/**
 * App shell: deep-navy sidebar on desktop, bottom navigation on phones.
 * One nav definition drives both, so they can never drift apart.
 */
export function AppLayout({ children }: { children: ReactNode }) {
  const { t } = usePrefs();
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [changingPassword, setChangingPassword] = useState(false);
  if (!user) return null;
  const nav = user.role === 'Admin' ? ADMIN_NAV : EMPLOYEE_NAV;

  async function signOut() {
    await logout();
    router.replace('/login');
  }

  const isActive = (to: string) =>
    to === '/admin' || to === '/home' ? pathname === to : pathname.startsWith(to);
  const linkClass = (active: boolean) =>
    `flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition ${
      active ? 'bg-primary text-white' : 'text-blue-100 hover:bg-navy-light hover:text-white'
    }`;

  return (
    <div className="min-h-dvh lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-navy p-4 text-white lg:flex">
        <div className="mb-8 flex items-center gap-3 px-2 pt-2">
          <BrandLogo size={44} />
          <div>
            <p className="font-extrabold leading-tight">HR Attendance</p>
            <p className="text-xs text-blue-200">by Zennova · {user.role}</p>
          </div>
        </div>
        <nav className="flex-1 space-y-1" aria-label="Main">
          {nav.map((item) => (
            <Link key={item.to} href={item.to} className={linkClass(isActive(item.to))}>
              {item.icon}
              {t(item.label)}
            </Link>
          ))}
        </nav>
        <div className="border-t border-white/10 pt-4">
          <Switches />
          <div className="mb-3 flex items-center gap-3 px-2">
            <Avatar name={user.fullName} />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{user.fullName}</p>
              <p className="truncate text-xs text-blue-200">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setChangingPassword(true)}
            className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-blue-100 hover:bg-navy-light hover:text-white"
          >
            <IconLock /> {t('Change password')}
          </button>
          <button
            type="button"
            onClick={signOut}
            className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-blue-100 hover:bg-navy-light hover:text-white"
          >
            <IconLogout /> {t('Sign out')}
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-40 flex items-center justify-between bg-navy px-4 py-3 text-white lg:hidden">
        <div className="flex items-center gap-2">
          <BrandLogo size={36} />
          <Switches />
        </div>
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => setChangingPassword(true)}
            aria-label="Change password"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full hover:bg-navy-light"
          >
            <IconLock />
          </button>
          <button
            type="button"
            onClick={signOut}
            aria-label="Sign out"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full hover:bg-navy-light"
          >
            <IconLogout />
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-5 sm:px-6 lg:pb-10 lg:pt-8">
        {children}
      </main>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden"
      >
        <div className="mx-auto flex max-w-lg">
          {nav.map((item) => (
            <Link
              key={item.to}
              href={item.to}
              className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold ${isActive(item.to) ? 'text-primary' : 'text-slate-500'}`}
            >
              {item.icon}
              {t(item.label)}
            </Link>
          ))}
        </div>
      </nav>

      {changingPassword && <ChangePasswordModal onClose={() => setChangingPassword(false)} />}
    </div>
  );
}
