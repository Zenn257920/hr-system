'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Avatar, Button, Drawer, Input, Spinner } from '../../components/ui';
import { usePrefs } from '../../components/Preferences';
import { Table } from '../../components/ui/Table';
import { apiClient, apiErrorMessage } from '../../lib/apiClient';
import { formatDate, formatTime, todayMonth } from '../../lib/format';
import type { AttendanceRecord, Employee, LeaveRequest } from '../../types';
type History = {
  attendance: AttendanceRecord[];
  leave: LeaveRequest[];
  allowances: Record<string, number | null>;
};
export function Profile({
  employee: e,
  close,
  onEdit,
}: {
  employee: Employee;
  close: () => void;
  onEdit?: () => void;
}) {
  const { t, my } = usePrefs();
  const [month, setMonth] = useState(todayMonth());
  const { data, error } = useQuery({
    queryKey: ['employees', e.id, 'history', month],
    queryFn: () =>
      apiClient
        .get<History>('/api/employees/' + e.id + '/history', { params: { month } })
        .then((r) => r.data),
  });
  return (
    <Drawer title={e.fullName + ' #' + e.id} onClose={close}>
      <div className="mb-4 flex gap-3 text-sm">
        <Avatar name={e.fullName} />
        <div>
          {e.position} · {e.departmentName} · {t(e.isActive ? 'Active' : 'Inactive')}
          <br />
          {e.email}
          <br />
          {e.shiftName ?? t('Company schedule')} · {e.joined || t('Account creation')} –{' '}
          {e.ended || t('Ongoing')}
        </div>
      </div>
      {onEdit && (
        <Button variant="ghost" className="mb-4 w-full" onClick={onEdit}>
          {t('Edit')}{' '}
        </Button>
      )}
      <Input
        label="Attendance month"
        type="month"
        value={month}
        onChange={(event) => setMonth(event.target.value)}
      />
      {error ? (
        <p role="alert">{t(apiErrorMessage(error))}</p>
      ) : !data ? (
        <Spinner />
      ) : (
        <>
          <details className="my-3">
            <summary className="cursor-pointer py-3 font-semibold">
              {t('Attendance history')}
            </summary>
            <Table
              sheet={[
                ['Day', 'Status', 'In', 'Out'],
                ...data.attendance.map((r) => [
                  formatDate(r.workDate, my),
                  t(r.status),
                  formatTime(r.checkInUtc, my),
                  formatTime(r.checkOutUtc, my),
                ]),
              ]}
            />
          </details>
          <h2 className="mb-2">{t('Leave balance')}</h2>
          <div className="mb-3 grid grid-cols-2 gap-3">
            {Object.entries(data.allowances).map(([name, cap]) => {
              const rows = data.leave.filter((r) => r.status === 'Approved' && r.type === name);
              const used = rows.reduce((sum, r) => sum + (r.units ?? 0), 0);
              const unknown = rows.some((r) => r.units == null);
              return (
                <div key={name} className="rounded-[14px] bg-slate-50 p-3 ring-1 ring-slate-200">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {['Annual', 'Sick', 'Casual', 'Unpaid'].includes(name) ? t(name) : name}
                  </p>
                  <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
                    {unknown ? '—' : cap === null ? used : cap - used}
                  </p>
                  <p className="text-xs text-slate-500">
                    {unknown
                      ? t('Needs reconciliation')
                      : cap === null
                        ? t('Used')
                        : `${t('Remaining')} · ${used} ${t('Used')}`}
                  </p>
                  {cap !== null && cap > 0 && !unknown && (
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.min(100, (used / cap) * 100)}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <Table
            sheet={[
              ['From', 'To', 'Type', 'Days', 'Status'],
              ...data.leave.map((r) => [
                formatDate(r.startDate, my),
                formatDate(r.endDate, my),
                ['Annual', 'Sick', 'Casual', 'Unpaid'].includes(r.type) ? t(r.type) : r.type,
                r.units,
                t(r.status),
              ]),
            ]}
          />
        </>
      )}
    </Drawer>
  );
}
