'use client';
import { usePrefs } from '@/ui/components/Preferences';

import { Avatar, EmptyState, StatusPill } from '../../components/ui';
import { formatTime } from '../../lib/format';
import type { AttendanceRecord } from '../../types';

/** Attendance rows shared by the admin list and reports — one rendering, no copies. */
export function AttendanceTable({
  rows,
  onCorrect,
  view = 'list',
}: {
  rows: AttendanceRecord[];
  onCorrect?: (row: AttendanceRecord) => void;
  view?: 'list' | 'table' | 'cards';
}) {
  const { t, my } = usePrefs();
  if (rows.length === 0)
    return <EmptyState message={t('No attendance records for this selection.')} />;
  if (view === 'cards')
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((row) => (
          <article
            key={`${row.employeeId}-${row.workDate}`}
            className="rounded-[14px] bg-slate-50 p-4 ring-1 ring-slate-200"
          >
            <div className="flex items-start gap-3">
              <Avatar name={row.employeeName} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-slate-900">{row.employeeName}</p>
                <p className="text-xs text-slate-500">{row.departmentName ?? t('No department')}</p>
              </div>
              <StatusPill status={row.status} />
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
              <div>
                <dt className="text-xs text-slate-500">{t('In')}</dt>
                <dd className="font-semibold tabular-nums">{formatTime(row.checkInUtc, my)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">{t('Out')}</dt>
                <dd className="font-semibold tabular-nums">{formatTime(row.checkOutUtc, my)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">{t('Hours')}</dt>
                <dd className="font-semibold tabular-nums">{row.workedHours ?? '—'}</dd>
              </div>
            </dl>
            {(row.missing || row.half) && (
              <p className="mt-2 text-xs text-slate-500">
                {t(row.missing ? 'Missing check-out' : '')}
                {row.half ? ` ${t(row.half)} ${t('Leave')}` : ''}
              </p>
            )}
            {onCorrect && row.status !== 'Upcoming' && (
              <button
                type="button"
                onClick={() => onCorrect(row)}
                className="mt-2 min-h-11 cursor-pointer rounded-lg px-2 text-sm font-semibold text-primary hover:bg-blue-50"
              >
                {t('Correct')}
              </button>
            )}
          </article>
        ))}
      </div>
    );
  if (view === 'table')
    return (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-3 font-semibold">{t('Employee')}</th>
              <th className="py-2 pr-3 font-semibold">{t('Department')}</th>
              <th className="py-2 pr-3 font-semibold">{t('In')}</th>
              <th className="py-2 pr-3 font-semibold">{t('Out')}</th>
              <th className="py-2 pr-3 font-semibold">{t('Hours')}</th>
              <th className="py-2 pr-3 font-semibold">{t('Status')}</th>
              {onCorrect && <th className="py-2 font-semibold" aria-label={t('Actions')} />}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr key={`${row.employeeId}-${row.workDate}`}>
                <td className="py-2 pr-3">
                  <span className="flex items-center gap-2">
                    <Avatar name={row.employeeName} />
                    <span className="font-semibold text-slate-900">{row.employeeName}</span>
                  </span>
                  {(row.missing || row.half) && (
                    <span className="block text-xs text-slate-500">
                      {t(row.missing ? 'Missing check-out' : '')}
                      {row.half ? ` ${t(row.half)} ${t('Leave')}` : ''}
                    </span>
                  )}
                </td>
                <td className="py-2 pr-3 text-slate-600">
                  {row.departmentName ?? t('No department')}
                </td>
                <td className="py-2 pr-3 tabular-nums">{formatTime(row.checkInUtc, my)}</td>
                <td className="py-2 pr-3 tabular-nums">{formatTime(row.checkOutUtc, my)}</td>
                <td className="py-2 pr-3 tabular-nums">{row.workedHours ?? '—'}</td>
                <td className="py-2 pr-3">
                  <StatusPill status={row.status} />
                </td>
                {onCorrect && (
                  <td className="py-2">
                    {row.status !== 'Upcoming' && (
                      <button
                        type="button"
                        onClick={() => onCorrect(row)}
                        className="min-h-11 cursor-pointer rounded-lg px-2 text-sm font-semibold text-primary hover:bg-blue-50"
                      >
                        {t('Correct')}
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  return (
    <ul className="divide-y divide-slate-100">
      {rows.map((row) => (
        <li
          key={`${row.employeeId}-${row.workDate}`}
          className="flex flex-wrap items-center gap-3 py-3"
        >
          <Avatar name={row.employeeName} />
          <div className="min-w-32 flex-1">
            <p className="truncate font-semibold text-slate-900">{row.employeeName}</p>
            <p className="text-xs text-slate-500">
              {row.missing ? t('Missing check-out') + ' · ' : ''}
              {row.half && t(row.half) + ' ' + t('Leave') + ' · '}
              {row.departmentName ?? t('No department')} · {t('In')}{' '}
              {formatTime(row.checkInUtc, my)} · {t('Out')} {formatTime(row.checkOutUtc, my)}
              {row.workedHours != null && ` · ${row.workedHours}h`}
            </p>
          </div>
          <StatusPill status={row.status} />
          {onCorrect && row.status !== 'Upcoming' && (
            <button
              type="button"
              onClick={() => onCorrect(row)}
              className="min-h-11 cursor-pointer rounded-lg px-2 text-sm font-semibold text-primary hover:bg-blue-50"
            >
              {t('Correct')}{' '}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

export const STATUS_FILTERS = [
  'All',
  'Present',
  'Late',
  'Absent',
  'OnLeave',
  'NotCheckedIn',
  'Upcoming',
] as const;

export function StatusFilterPills({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = usePrefs();
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={t('Filter by status')}>
      {STATUS_FILTERS.map((status) => (
        <button
          key={status}
          type="button"
          onClick={() => onChange(status)}
          aria-pressed={value === status}
          className={`min-h-11 cursor-pointer rounded-full px-4 py-2 text-sm font-semibold transition ${
            value === status
              ? 'bg-primary text-white'
              : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
          }`}
        >
          {t(
            status === 'OnLeave'
              ? 'On Leave'
              : status === 'NotCheckedIn'
                ? 'Not Checked In'
                : status,
          )}
        </button>
      ))}
    </div>
  );
}
