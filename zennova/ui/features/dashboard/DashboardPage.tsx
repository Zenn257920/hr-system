'use client';
import { usePrefs } from '../../components/Preferences';
import {
  IconUsers,
  IconCalendar,
  IconCheckSquare,
  IconClock,
  IconLogout,
  IconChart,
  IconLock,
} from '../../components/ui/icons';
import { zone } from '@/lib/time';
import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, EmptyState, PageHeader, Spinner, Select, Avatar } from '../../components/ui';
import { digits, formatTime, formatDate } from '../../lib/format';
import type { DashboardToday } from '../../types';
import { dashboardApi } from './api';
import { useAuth } from '../auth/AuthContext';
export function Chart({ days }: { days: DashboardToday['days'] }) {
  const { t, my } = usePrefs();
  const max = Math.max(1, ...days.map((d) => d.present + d.late));
  const [selected, set] = useState('');
  const point = days.find((d) => d.date === selected) ?? days.at(-1);
  if (!point) return <EmptyState message={t('No check-ins in this period.')} />;
  return (
    <>
      <div className="my-3 flex-wrap flex gap-4 text-xs font-semibold">
        <span>
          {formatDate(days[0].date, my)} – {formatDate(days.at(-1)!.date, my)}
        </span>
        <span className="text-emerald-700">● {t('Present')}</span>
        <span className="text-amber-700">● {t('Late')}</span>
      </div>
      <div className="flex items-end gap-1 overflow-x-auto p-1" aria-label={t('Daily check-ins')}>
        {days.map((d) => {
          const label =
            formatDate(d.date, my) +
            ' · ' +
            d.present +
            ' ' +
            t('Present') +
            ' · ' +
            d.late +
            ' ' +
            t('Late');
          return (
            <button
              key={d.date}
              title={label}
              aria-label={label}
              onFocus={() => set(d.date)}
              onMouseEnter={() => set(d.date)}
              onClick={() => set(d.date)}
              aria-pressed={point === d}
              className="aria-pressed:bg-slate-100 min-w-8 flex-1 rounded-lg text-xs hover:bg-slate-50"
            >
              {d.present + d.late}
              <span className="mx-auto my-2 flex h-28 max-w-9 flex-col justify-end overflow-hidden rounded-t-md bg-slate-100">
                {[d.late, d.present].map((n, i) => (
                  <span
                    key={i}
                    data-bar={n}
                    className={i ? 'bg-emerald-500 transition-all' : 'bg-amber-400 transition-all'}
                    style={{ height: (n * 100) / max + '%', minHeight: n ? 3 : 0 }}
                  />
                ))}
              </span>
              {my ? digits(d.date.slice(8)) : d.date.slice(8)}
            </button>
          );
        })}
      </div>
      <p role="status" className="mt-2 text-sm">
        {formatDate(point.date, my)} · {point.present} {t('Present')} · {point.late} {t('Late')} ·{' '}
        {point.attendanceRate ?? '—'}
        {point.attendanceRate !== null ? '%' : ''}
      </p>
    </>
  );
}
export function DashboardPage() {
  const { t, my } = usePrefs();
  const { user } = useAuth();
  const [view, set] = useState('7');
  const { data: d, isLoading } = useQuery({
    queryKey: ['dashboard', view],
    queryFn: () => dashboardApi.today(view),
    refetchInterval: 30000,
  });
  if (isLoading) return <Spinner />;
  if (!d) return <p role="alert">{t('Unable to load attendance. Please retry.')}</p>;
  const hour = Number(
    new Intl.DateTimeFormat('en', { hour: 'numeric', hourCycle: 'h23', timeZone: zone }).format(
      new Date(),
    ),
  );
  const name = user?.fullName.trim();
  const greeting = t(hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening');
  const expected = d.present + d.late + d.absent + d.waiting;
  return (
    <>
      {d.logo && <img alt={d.company} src={d.logo} className="mb-3 h-10" />}
      <PageHeader
        title={name ? greeting + ', ' + name : greeting}
        subtitle={d.company + ' · ' + formatDate(d.date, my)}
        action={
          <Link
            className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white"
            href="/admin/qr-screen"
          >
            {t('Open office QR')}{' '}
          </Link>
        }
      />
      <div className="grid auto-rows-fr grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {(
          [
            ['Employees', d.total, '', 'text-primary'],
            ['Present', d.present, 'Present', 'text-emerald-700'],
            ['Late', d.late, 'Late', 'text-amber-700'],
            ['Absent', d.absent, 'Absent', 'text-red-700'],
            ['On Leave', d.onLeave, 'OnLeave', 'text-violet-700'],
            ['Not Checked In', d.waiting, 'NotCheckedIn', 'text-slate-600'],
          ] as const
        ).map(([label, value, status, color], i) => {
          const Icon = [IconUsers, IconCheckSquare, IconClock, IconLogout, IconCalendar, IconClock][
            i
          ];
          return (
            <Link
              key={label}
              href={status ? '/admin/attendance?status=' + status : '/admin/employees?active=1'}
              className="flex flex-col justify-between focus-visible:ring-primary rounded-[14px] bg-white p-4 ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-blue-300"
            >
              <p className="text-sm text-slate-600">{t(label)}</p>
              <div className={'flex flex-wrap items-center justify-between ' + color}>
                <strong className={'block text-[32px] font-bold tabular-nums ' + color}>
                  {value}
                </strong>
                <span className="rounded-xl bg-current/10 p-2">
                  <Icon size={18} />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
      <div className="my-4 quick-actions grid grid-cols-2 gap-2 xl:flex xl:flex-wrap text-sm font-semibold text-primary">
        <Link href="/admin/employees?add=1">
          <IconUsers /> {t('Add employee')}
        </Link>
        <Link href="/admin/leave">
          <IconCalendar /> {t('Review leave')} ({d.pending})
        </Link>
        <Link href="/admin/reports">
          <IconChart /> {t('Export reports')}
        </Link>
        <Link href="/admin/settings">
          <IconLock /> {t('Settings')}
        </Link>
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="min-w-0 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2>{t('Attendance today')} </h2>
            <Select label="Period" value={view} onChange={(e) => set(e.target.value)}>
              <option value="7">{t('7 days')}</option>
              <option value="30">{t('30 days')}</option>
              <option value="monthly">{t('This month')}</option>
            </Select>
          </div>
          {d.attendanceRate === null ? (
            <p className="my-3 font-medium">
              {t(
                d.holidays.some(([date]) => date === d.date)
                  ? 'Non-working day'
                  : d.onLeave
                    ? 'No attendance expected'
                    : 'No employees scheduled',
              )}
            </p>
          ) : (
            <div className="flex items-center gap-4 py-2">
              <svg
                width="84"
                height="84"
                viewBox="0 0 84 84"
                role="img"
                aria-label={t('Attendance') + ' ' + (d.attendanceRate ?? 0) + '%'}
              >
                <circle
                  cx="42"
                  cy="42"
                  r="34"
                  fill="none"
                  stroke="var(--color-slate-200)"
                  strokeWidth="10"
                />
                <circle
                  cx="42"
                  cy="42"
                  r="34"
                  fill="none"
                  stroke="var(--color-emerald-600)"
                  strokeWidth="10"
                  strokeLinecap={d.attendanceRate ? 'round' : 'butt'}
                  strokeDasharray={`${((d.attendanceRate ?? 0) / 100) * 213.6} 213.6`}
                  transform="rotate(-90 42 42)"
                />
                <text
                  x="42"
                  y="47"
                  textAnchor="middle"
                  fontSize="16"
                  fontWeight="700"
                  fill="currentColor"
                >
                  {d.attendanceRate === null ? '—' : d.attendanceRate + '%'}
                </text>
              </svg>
              <p className="text-sm text-slate-500">
                {t('Attendance rate')}
                <br />
                <span className="font-semibold text-slate-800">
                  {d.present + d.late} / {expected}
                </span>
              </p>
            </div>
          )}
          <Chart days={d.days} />
        </Card>
        <Card className="lg:col-span-2">
          <h2>{t('Recent activity')}</h2>
          {!d.events.length && <EmptyState message={t('No check-ins recorded today.')} />}
          {d.events.map((e, i) => (
            <div className="flex items-center gap-2 py-2 text-sm" key={i}>
              <Avatar name={e.name} />
              <span className="min-w-0 flex-1">{e.name}</span>
              {t(e.action)} {formatTime(e.at, my)}
            </div>
          ))}
        </Card>
      </div>
      <div className="mt-4 grid gap-4 text-sm md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <h2>{t('Pending leave')}</h2>
          <p className="text-3xl font-bold tabular-nums">{d.pending}</p>
          <Link className="font-semibold text-primary" href="/admin/leave">
            {t('Review requests')}
          </Link>
        </Card>
        <Card>
          <h2>{t('By department')}</h2>
          {d.departments.map((x) => (
            <p key={x.name}>
              {x.name || t('Unassigned')} · {x.present + x.late} {t('In')} ·{' '}
              {x.attendanceRate === null ? '—' : x.attendanceRate + '%'}
            </p>
          ))}
          {!d.departments.length && t('No scheduled staff')}
        </Card>
        <Card>
          <h2>{t('Late arrivals')}</h2>
          {d.lateNames.join(', ') || t('None today')}
        </Card>
        <Card>
          <h2>{t('Upcoming holidays')}</h2>
          {d.holidays.map(([day, name]) => (
            <p key={day}>
              {formatDate(day, my)} · {name}
            </p>
          ))}
          {!d.holidays.length && t('None scheduled')}
        </Card>
      </div>
    </>
  );
}
