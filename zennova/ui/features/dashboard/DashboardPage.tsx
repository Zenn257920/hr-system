'use client';
import { usePrefs } from '../../components/Preferences';
import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, EmptyState, PageHeader, Spinner, Select, Avatar } from '../../components/ui';
import { formatTime, formatDate } from '../../lib/format';
import type { DashboardToday } from '../../types';
import { dashboardApi } from './api';
import { useAuth } from '../auth/AuthContext';
export function Chart({ days }: { days: DashboardToday['days'] }) {
  const max = Math.max(0, ...days.map((d) => d.present + d.late));
  const [selected, set] = useState('');
  const point = days.find((d) => d.date === selected) ?? days.at(-1);
  if (!max || !point) return <EmptyState message="No check-ins in this period." />;
  return (
    <>
      <div className="my-4 flex gap-4 text-xs font-semibold">
        <span className="text-emerald-700">● Present</span>
        <span className="text-amber-700">● Late</span>
      </div>
      <div className="flex items-end gap-1 overflow-x-auto py-2" aria-label="Daily check-ins">
        {days.map((d) => {
          const label = formatDate(d.date) + ' · ' + d.present + ' present · ' + d.late + ' late';
          return (
            <button
              key={d.date}
              title={label}
              aria-label={label}
              onFocus={() => set(d.date)}
              onMouseEnter={() => set(d.date)}
              onClick={() => set(d.date)}
              className="min-w-8 flex-1 rounded-lg text-xs hover:bg-slate-50"
            >
              {d.present + d.late}
              <span className="mx-auto my-2 flex h-36 max-w-9 flex-col justify-end overflow-hidden rounded-t-md bg-slate-100">
                {[d.late, d.present].map((n, i) => (
                  <span
                    key={i}
                    data-bar={n}
                    className={i ? 'bg-emerald-500 transition-all' : 'bg-amber-400 transition-all'}
                    style={{ height: (n * 100) / max + '%', minHeight: n ? 3 : 0 }}
                  />
                ))}
              </span>
              {d.date.slice(8)}
            </button>
          );
        })}
      </div>
      <p role="status" className="mt-2 text-sm">
        {formatDate(point.date)} · {point.present} present · {point.late} late ·{' '}
        {point.attendanceRate ?? '—'}
        {point.attendanceRate !== null ? '%' : ''}
      </p>
    </>
  );
}
export function DashboardPage() {
  const { t } = usePrefs();
  const { user } = useAuth();
  const [view, set] = useState('7');
  const { data: d, isLoading } = useQuery({
    queryKey: ['dashboard', view],
    queryFn: () => dashboardApi.today(view),
    refetchInterval: 30000,
  });
  if (isLoading) return <Spinner />;
  if (!d) return <EmptyState message="Unable to load attendance. Please retry." />;
  return (
    <>
      {d.logo && <img alt={d.company} src={d.logo} className="mb-3 h-10" />}
      <PageHeader
        title={'Hello, ' + user?.fullName.split(' ')[0]}
        subtitle={d.company + ' · ' + formatDate(d.date)}
        action={
          <Link
            className="rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white"
            href="/admin/qr-screen"
          >
            Open office QR
          </Link>
        }
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {(
          [
            ['Employees', d.total, '', 'text-primary'],
            ['Present', d.present, 'Present', 'text-emerald-700'],
            ['Late', d.late, 'Late', 'text-amber-700'],
            ['Absent', d.absent, 'Absent', 'text-red-700'],
            ['On Leave', d.onLeave, 'OnLeave', 'text-violet-700'],
            ['Not Checked In', d.waiting, 'NotCheckedIn', 'text-slate-600'],
          ] as const
        ).map(([label, value, status, color]) => (
          <Link
            key={label}
            href={status ? '/admin/attendance?status=' + status : '/admin/employees?active=1'}
            className="rounded-[14px] bg-white p-4 ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-md hover:ring-blue-300"
          >
            <p className="text-sm text-slate-600">{t(label)}</p>
            <strong className={'block text-[32px] font-bold tabular-nums ' + color}>{value}</strong>
          </Link>
        ))}
      </div>
      <div className="my-4 flex flex-wrap gap-x-5 text-sm font-semibold text-primary">
        <Link href="/admin/employees?add=1">+ Add employee</Link>
        <Link href="/admin/leave">Review leave ({d.pending})</Link>
        <Link href="/admin/reports">Export reports</Link>
        <Link href="/admin/settings">Settings</Link>
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="min-w-0 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2>
              Attendance today
              <br />
              <strong className="text-2xl">
                {d.attendanceRate === null ? '—' : d.attendanceRate + '%'}
              </strong>
            </h2>
            <Select label="Period" value={view} onChange={(e) => set(e.target.value)}>
              <option value="7">7 days</option>
              <option value="30">30 days</option>
              <option value="monthly">This month</option>
            </Select>
          </div>
          <div className="flex items-center gap-4 py-2"><svg width="84" height="84" viewBox="0 0 84 84" role="img" aria-label={'Attendance '+(d.attendanceRate??0)+'%'}>
<circle cx="42" cy="42" r="34" fill="none" stroke="#e2e8f0" strokeWidth="10"/>
<circle cx="42" cy="42" r="34" fill="none" stroke="#059669" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${((d.attendanceRate??0)/100)*213.6} 213.6`} transform="rotate(-90 42 42)"/>
<text x="42" y="47" textAnchor="middle" fontSize="16" fontWeight="700" fill="currentColor">{d.attendanceRate===null?'—':d.attendanceRate+'%'}</text></svg>
<p className="text-sm text-slate-500">{t('Attendance rate')}<br/><span className="font-semibold text-slate-800">{d.present+d.late} / {d.total}</span></p></div>
<Chart days={d.days} />
        </Card>
        <Card className="lg:col-span-2">
          <h2>Recent activity</h2>
          {!d.events.length && <EmptyState message="No scans today." />}
          {d.events.map((e, i) => (
            <div className="flex items-center gap-2 py-2 text-sm" key={i}>
              <Avatar name={e.name} />
              <span className="min-w-0 flex-1">{e.name}</span>
              {e.action} {formatTime(e.at)}
            </div>
          ))}
        </Card>
      </div>
      <div className="mt-4 grid gap-4 text-sm md:grid-cols-2 xl:grid-cols-4">
        <Card><h2>Pending leave</h2><p className="text-3xl font-bold tabular-nums">{d.pending}</p><Link className="font-semibold text-primary" href="/admin/leave">Review requests</Link></Card>
        <Card>
          <h2>By department</h2>
          {d.departments.map((x) => (
            <p key={x.name}>
              {x.name || 'Unassigned'} · {x.present + x.late} in ·{' '}
              {x.attendanceRate === null ? '—' : x.attendanceRate + '%'}
            </p>
          ))}
          {!d.departments.length && 'No scheduled staff'}
        </Card>
        <Card>
          <h2>Late arrivals</h2>
          {d.lateNames.join(', ') || 'None today'}
        </Card>
        <Card>
          <h2>Upcoming holidays</h2>
          {d.holidays.map(([day, name]) => (
            <p key={day}>
              {formatDate(day)} · {name}
            </p>
          ))}
          {!d.holidays.length && 'None scheduled'}
        </Card>
      </div>
    </>
  );
}
