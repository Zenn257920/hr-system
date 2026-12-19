'use client';
import { useEffect, useState, type ReactNode } from 'react';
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
  IconCheckSquare,
  IconClock,
  IconDashboard,
  IconFolder,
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
const GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Workspace',
    items: [
      { to: '/admin', label: 'Dashboard', icon: <IconDashboard /> },
      { to: '/admin/attendance', label: 'Attendance', icon: <IconClock /> },
      { to: '/admin/qr-screen', label: 'QR Screen', icon: <IconQr /> },
    ],
  },
  {
    title: 'Management',
    items: [
      { to: '/admin/employees', label: 'Employees', icon: <IconUsers /> },
      { to: '/admin/leave', label: 'Leave Requests', icon: <IconCalendar /> },
      { to: '/admin/projects', label: 'Projects', icon: <IconFolder /> },
      { to: '/admin/tasks', label: 'Tasks', icon: <IconCheckSquare /> },
    ],
  },
  {
    title: 'Insights',
    items: [
      { to: '/admin/reports', label: 'Reports', icon: <IconChart /> },
      { to: '/admin/timesheet', label: 'Timesheet', icon: <IconClock /> },
    ],
  },
  { title: 'System', items: [{ to: '/admin/settings', label: 'Settings', icon: <IconLock /> }] },
];
const EMPLOYEE_NAV: NavItem[] = [
  { to: '/home', label: 'Home', icon: <IconHome /> },
  { to: '/my-attendance', label: 'Attendance', icon: <IconClock /> },
  { to: '/my-leave', label: 'Leave', icon: <IconCalendar /> },
  { to: '/my-tasks', label: 'My tasks', icon: <IconCheckSquare /> },
  { to: '/my-timesheet', label: 'Timesheet', icon: <IconClock /> },
];
export function AppLayout({ children }: { children: ReactNode }) {
  const { t, my } = usePrefs();
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [changingPassword, setChangingPassword] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  useEffect(() => {
    setMoreOpen(false);
    setProfileOpen(false);
  }, [pathname]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreOpen(false);
        setProfileOpen(false);
      }
    };
    addEventListener('keydown', h);
    return () => removeEventListener('keydown', h);
  }, []);
  useEffect(() => {
    if (!moreOpen && !profileOpen) return;
    const trigger = document.activeElement as HTMLElement;
    const panel = document.querySelector<HTMLElement>(moreOpen ? '[data-sheet]' : '[data-profile]');
    panel?.querySelector<HTMLElement>('a,button')?.focus();
    const close = (event: PointerEvent) => {
      if (
        profileOpen &&
        !panel?.contains(event.target as Node) &&
        !(event.target as Element).closest('aside button[aria-expanded]')
      )
        setProfileOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      trigger?.focus();
    };
  }, [moreOpen, profileOpen]);
  if (!user) return null;
  const admin = user.role === 'Admin';
  async function signOut() {
    if (document.querySelector('[data-unsaved=true]') && !confirm(t('Discard unsaved changes?')))
      return;
    await logout();
    router.replace('/login');
  }
  const isActive = (to: string) =>
    to === '/admin' || to === '/home' ? pathname === to : pathname.startsWith(to);
  const linkClass = (active: boolean) =>
    `flex min-h-11 items-center gap-3 rounded-[9px] px-3 py-2 text-sm font-medium ${collapsed ? 'justify-center px-0' : ''} ${active ? 'bg-primary text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white'}`;
  const crumb =
    (admin ? GROUPS.flatMap((g) => g.items) : EMPLOYEE_NAV).find((item) => item.to === pathname)
      ?.label ?? 'Home';
  const mobile: NavItem[] = admin
    ? [
        { to: '/admin', label: 'Home', icon: <IconHome /> },
        { to: '/admin/attendance', label: 'Attendance', icon: <IconClock /> },
        { to: '/admin/qr-screen', label: 'QR', icon: <IconQr /> },
        { to: '/admin/employees', label: 'Employees', icon: <IconUsers /> },
      ]
    : [
        { to: '/home', label: 'Home', icon: <IconHome /> },
        { to: '/my-attendance', label: 'Attendance', icon: <IconClock /> },
        { to: '/home', label: 'QR', icon: <IconQr /> },
        { to: '/my-leave', label: 'Leave', icon: <IconCalendar /> },
      ];
  const moreItems: NavItem[] = admin
    ? [
        { to: '/admin/leave', label: 'Leave', icon: <IconCalendar /> },
        { to: '/admin/projects', label: 'Projects', icon: <IconFolder /> },
        { to: '/admin/tasks', label: 'Tasks', icon: <IconCheckSquare /> },
        { to: '/admin/timesheet', label: 'Timesheet', icon: <IconClock /> },
        { to: '/admin/reports', label: 'Reports', icon: <IconChart /> },
        { to: '/admin/settings', label: 'Settings', icon: <IconLock /> },
      ]
    : [
        { to: '/my-leave', label: 'Leave', icon: <IconCalendar /> },
        { to: '/my-tasks', label: 'My tasks', icon: <IconCheckSquare /> },
        { to: '/my-timesheet', label: 'Timesheet', icon: <IconClock /> },
      ];
  return (
    <div className="min-h-dvh md:flex">
      <aside
        className={`sticky top-0 hidden h-dvh shrink-0 flex-col bg-navy p-3 text-white transition-[width] duration-200 md:flex ${collapsed ? 'w-[72px]' : 'w-52 lg:w-64'}`}
      >
        <div
          className={`mb-6 flex items-center gap-3 px-2 pt-2 ${collapsed ? 'justify-center px-0' : ''}`}
        >
          <BrandLogo size={40} />
          {!collapsed && (
            <div>
              <p className="font-semibold leading-tight">{t('HR Attendance')}</p>
              <p className="text-xs text-slate-400">
                {t('by Zennova')} · {t(user.role)}
              </p>
            </div>
          )}
        </div>
        <nav className="flex-1 space-y-5 overflow-y-auto" aria-label={t('Main')}>
          {admin ? (
            GROUPS.map((g) => (
              <div key={g.title}>
                {!collapsed && (
                  <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {t(g.title)}
                  </p>
                )}
                <div className="space-y-1">
                  {g.items.map((item) => (
                    <Link
                      key={item.to}
                      href={item.to}
                      title={collapsed ? t(item.label) : undefined}
                      aria-label={t(item.label)}
                      className={linkClass(isActive(item.to))}
                    >
                      {item.icon}
                      {!collapsed && t(item.label)}
                    </Link>
                  ))}
                </div>
              </div>
            ))
          ) : (
            <div className="space-y-1">
              {EMPLOYEE_NAV.map((item) => (
                <Link
                  key={item.to}
                  href={item.to}
                  title={collapsed ? t(item.label) : undefined}
                  className={linkClass(isActive(item.to))}
                >
                  {item.icon}
                  {!collapsed && t(item.label)}
                </Link>
              ))}
            </div>
          )}
        </nav>
        <div className="relative border-t border-white/10 pt-3">
          {profileOpen && (
            <div
              className="fixed bottom-20 left-2 z-50 mb-2 w-48 rounded-[14px] bg-white p-2 text-slate-800 shadow-xl ring-1 ring-slate-200"
              role="group"
              data-profile
            >
              <div className="px-3 py-2">
                <Switches />
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  setChangingPassword(true);
                }}
                className="flex min-h-11 w-full items-center gap-3 rounded-[9px] px-3 text-sm hover:bg-slate-50"
              >
                <IconLock />
                {t('Change password')}
              </button>
              <button
                type="button"
                onClick={signOut}
                className="flex min-h-11 w-full items-center gap-3 rounded-[9px] px-3 text-sm hover:bg-slate-50"
              >
                <IconLogout />
                {t('Sign out')}
              </button>
            </div>
          )}
          <button
            type="button"
            aria-label={collapsed ? user.fullName : undefined}
            aria-expanded={profileOpen}
            onClick={() => setProfileOpen(!profileOpen)}
            className={`flex min-h-11 w-full items-center gap-3 rounded-[9px] px-2 hover:bg-white/10 ${collapsed ? 'justify-center px-0' : ''}`}
          >
            <Avatar name={user.fullName} />
            {!collapsed && (
              <span className="min-w-0 text-left">
                <span className="block truncate text-sm font-semibold">{user.fullName}</span>
                <span className="block truncate text-xs text-slate-400">{user.email}</span>
              </span>
            )}
          </button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-40 flex min-h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="shrink-0 md:hidden">
              <BrandLogo size={32} />
            </span>
            <button
              type="button"
              aria-label={t('Toggle sidebar')}
              className="hidden h-11 w-11 items-center justify-center rounded-[9px] hover:bg-slate-100 md:flex"
              onClick={() => setCollapsed(!collapsed)}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <nav aria-label={t('Breadcrumb')} className="text-sm text-slate-500">
              <span className="hidden md:inline">Zennova HR /</span>{' '}
              <span className="font-semibold capitalize text-slate-800">{t(crumb)}</span>
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <Switches />
            <Avatar name={user.fullName} />
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 pb-28 pt-5 sm:px-6 md:pb-10 md:pt-6">
          {children}
        </main>
      </div>
      <nav
        aria-label={t('Main')}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {mobile.map((item, i) => (
            <Link
              key={item.label + i}
              href={item.to}
              aria-current={isActive(item.to) ? 'page' : undefined}
              className={`flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 px-1 py-2 text-[10px] font-semibold ${item.label === 'QR' || isActive(item.to) ? 'text-primary' : 'text-slate-500'}`}
            >
              <span
                className={
                  item.label === 'QR'
                    ? 'flex h-10 w-10 items-center justify-center rounded-full bg-primary text-white shadow'
                    : ''
                }
              >
                {item.icon}
              </span>
              <span className="max-w-full">
                {my && item.label === 'Attendance'
                  ? t('Attendance (short)')
                  : my && item.label === 'Employees'
                    ? t('Employees (short)')
                    : t(item.label)}
              </span>
            </Link>
          ))}
          <button
            type="button"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen(true)}
            aria-haspopup="dialog"
            className="flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 px-1 py-2 text-[10px] font-semibold text-slate-500"
          >
            <span aria-hidden className="text-lg leading-none">
              •••
            </span>
            <span>{t('More')}</span>
          </button>
        </div>
      </nav>
      {moreOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 md:hidden"
          role="dialog"
          data-sheet
          aria-modal="true"
          aria-label={t('More')}
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="absolute max-h-[92dvh] overflow-y-auto inset-x-0 bottom-0 rounded-t-3xl bg-white p-4"
            style={{ paddingBottom: 'calc(1rem + env(safe-area-inset-bottom))' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-300" />
            {moreItems.map((item) => (
              <Link
                key={item.to}
                href={item.to}
                onClick={() => setMoreOpen(false)}
                className="flex min-h-12 items-center gap-3 rounded-[9px] px-3 text-sm font-medium hover:bg-slate-50"
              >
                {item.icon}
                {t(item.label)}
              </Link>
            ))}
            <div className="px-3 py-2">
              <Switches />
            </div>
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                setChangingPassword(true);
              }}
              className="flex min-h-12 w-full items-center gap-3 rounded-[9px] px-3 text-sm hover:bg-slate-50"
            >
              <IconLock />
              {t('Change password')}
            </button>
            <button
              type="button"
              onClick={signOut}
              className="flex min-h-12 w-full items-center gap-3 rounded-[9px] px-3 text-sm hover:bg-slate-50"
            >
              <IconLogout />
              {t('Sign out')}
            </button>
          </div>
        </div>
      )}
      {changingPassword && <ChangePasswordModal onClose={() => setChangingPassword(false)} />}
    </div>
  );
}
