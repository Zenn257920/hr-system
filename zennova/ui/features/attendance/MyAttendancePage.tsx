'use client';

import { Calendar } from '../../components/ui/Calendar';
import { Corrections } from './Corrections';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, EmptyState, Input, PageHeader, Spinner, StatusPill } from '../../components/ui';
import { formatDate, formatTime, todayMonth } from '../../lib/format';
import { attendanceApi } from './api';

export function MyAttendancePage() {
  const [month, setMonth] = useState(todayMonth());
  const { data, isLoading, error } = useQuery({
    queryKey: ['attendance', 'me', month],
    queryFn: () => attendanceApi.mine(month),
  });

  const present = data?.filter((r) => r.status === 'Present').length ?? 0;
  const late = data?.filter((r) => r.status === 'Late').length ?? 0;

  return (
    <>
      <PageHeader
        title="My attendance"
        subtitle={data ? `${present} present · ${late} late this month` : undefined}
      />
      <div className="mb-4 max-w-xs">
        <Input
          label="Month"
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        />
      </div>
      <Card>
        <Calendar
          month={month}
          summary={(day) => data?.find((r) => r.workDate === day)?.status || ''}
          onSelect={(day) => document.getElementById(day)?.scrollIntoView({ block: 'center' })}
        />
        {error ? (
          <p role="alert">Could not load attendance.</p>
        ) : isLoading || !data ? (
          <Spinner />
        ) : data.length === 0 ? (
          <EmptyState message="No attendance records this month." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.map((row) => (
              <li id={row.workDate} key={row.workDate} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900">{formatDate(row.workDate)}</p>
                  <p className="text-xs text-slate-500">
                    In {formatTime(row.checkInUtc)} · Out {formatTime(row.checkOutUtc)}
                    {row.workedHours != null && ` · ${row.workedHours}h`}
                  </p>
                </div>
                <StatusPill status={row.status} />
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Corrections />
    </>
  );
}
