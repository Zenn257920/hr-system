'use client';

import { Avatar, EmptyState, StatusPill } from '../../components/ui';
import { formatTime } from '../../lib/format';
import type { AttendanceRecord } from '../../types';

/** Attendance rows shared by the admin list and reports — one rendering, no copies. */
export function AttendanceTable({
  rows,
  onCorrect,
}: {
  rows: AttendanceRecord[];
  onCorrect?: (row: AttendanceRecord) => void;
}) {
  if (rows.length === 0) return <EmptyState message="No attendance records for this selection." />;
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
