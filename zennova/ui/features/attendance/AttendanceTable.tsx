'use client';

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
  if (rows.length === 0) return <EmptyState message="No attendance records for this selection." />;
  if (view === 'cards')
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((row) => (
          <article key={`${row.employeeId}-${row.workDate}`} className="rounded-[14px] bg-slate-50 p-4 ring-1 ring-slate-200">
            <div className="flex items-start gap-3">
              <Avatar name={row.employeeName} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-slate-900">{row.employeeName}</p>
                <p className="text-xs text-slate-500">{row.departmentName ?? 'No department'}</p>
              </div>
              <StatusPill status={row.status} />
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
              <div><dt className="text-xs text-slate-500">In</dt><dd className="font-semibold tabular-nums">{formatTime(row.checkInUtc)}</dd></div>
              <div><dt className="text-xs text-slate-500">Out</dt><dd className="font-semibold tabular-nums">{formatTime(row.checkOutUtc)}</dd></div>
              <div><dt className="text-xs text-slate-500">Hours</dt><dd className="font-semibold tabular-nums">{row.workedHours ?? '—'}</dd></div>
            </dl>
            {(row.missing || row.half) && (
              <p className="mt-2 text-xs text-slate-500">{row.missing ? 'Missing check-out' : ''}{row.half ? ` ${row.half} leave` : ''}</p>
            )}
            {onCorrect && row.status !== 'Upcoming' && (
              <button type="button" onClick={() => onCorrect(row)} className="mt-2 min-h-11 cursor-pointer rounded-lg px-2 text-sm font-semibold text-primary hover:bg-blue-50">Correct</button>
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
              <th className="py-2 pr-3 font-semibold">Employee</th>
              <th className="py-2 pr-3 font-semibold">Department</th>
              <th className="py-2 pr-3 font-semibold">In</th>
              <th className="py-2 pr-3 font-semibold">Out</th>
              <th className="py-2 pr-3 font-semibold">Hours</th>
              <th className="py-2 pr-3 font-semibold">Status</th>
              {onCorrect && <th className="py-2 font-semibold" aria-label="Actions" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr key={`${row.employeeId}-${row.workDate}`}>
                <td className="py-2 pr-3">
                  <span className="flex items-center gap-2"><Avatar name={row.employeeName} /><span className="font-semibold text-slate-900">{row.employeeName}</span></span>
                  {(row.missing || row.half) && <span className="block text-xs text-slate-500">{row.missing ? 'Missing check-out' : ''}{row.half ? ` ${row.half} leave` : ''}</span>}
                </td>
                <td className="py-2 pr-3 text-slate-600">{row.departmentName ?? 'No department'}</td>
                <td className="py-2 pr-3 tabular-nums">{formatTime(row.checkInUtc)}</td>
                <td className="py-2 pr-3 tabular-nums">{formatTime(row.checkOutUtc)}</td>
                <td className="py-2 pr-3 tabular-nums">{row.workedHours ?? '—'}</td>
                <td className="py-2 pr-3"><StatusPill status={row.status} /></td>
                {onCorrect && (
                  <td className="py-2">
                    {row.status !== 'Upcoming' && (
                      <button type="button" onClick={() => onCorrect(row)} className="min-h-11 cursor-pointer rounded-lg px-2 text-sm font-semibold text-primary hover:bg-blue-50">Correct</button>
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
              {row.missing ? 'Missing check-out · ' : ''}
              {row.half && row.half + ' leave · '}
              {row.departmentName ?? 'No department'} · In {formatTime(row.checkInUtc)} · Out{' '}
              {formatTime(row.checkOutUtc)}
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
              Correct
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
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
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
          {status === 'OnLeave'
            ? 'On Leave'
            : status === 'NotCheckedIn'
              ? 'Not Checked In'
              : status}
        </button>
      ))}
    </div>
  );
}
