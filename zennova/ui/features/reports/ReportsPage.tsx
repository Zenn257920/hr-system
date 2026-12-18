'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { monthRange, addDays, yangonToday } from '@/lib/time';
import { apiClient, apiErrorMessage } from '../../lib/apiClient';
import { download, type Sheet } from '../../lib/export';
import { formatTime, todayMonth } from '../../lib/format';
import { Button, Card, Input, PageHeader, Select, Spinner } from '../../components/ui';
import { Table } from '../../components/ui/Table';
import type { AttendanceRecord } from '../../types';
export function ReportsPage() {
  const [rate, setRate] = useState('');
  const [period, setPeriod] = useState('Month'),
    [month, setMonth] = useState(todayMonth()),
    [date, setDate] = useState(yangonToday()),
    [end, setEnd] = useState(date);
  const [department, setDept] = useState(''),
    [person, setPerson] = useState(''),
    [mode, setMode] = useState('Summary');
  const monthly = monthRange(month);
  const from = period === 'Month' ? monthly.from : date,
    to =
      period === 'Month'
        ? addDays(monthly.to, -1)
        : period === 'Custom'
          ? end
          : period === 'Week' && date
            ? addDays(date, 6)
            : date;
  const q = useQuery({
    queryKey: ['attendance', 'range', from, to],
    queryFn: () =>
      apiClient
        .get<AttendanceRecord[]>('/api/attendance', { params: { from, to } })
        .then((r) => r.data),
    enabled: !!from && !!to,
  });
  const all = (q.data ?? []).filter((r) => r.status !== 'Upcoming');
  const employees = new Map(all.map((r) => [r.employeeId, r.employeeName]));
  const rows = all.filter(
    (r) =>
      (!department || department === r.departmentName) &&
      (!person || Number(person) === r.employeeId),
  );
  const sheet: Sheet = [];
  if (mode === 'Summary' || mode === 'Trend' || mode === 'Payroll preview') {
    const trend = mode === 'Trend';
    sheet.push([
      trend ? 'Date' : 'Employee',
      trend ? 'Staff' : 'Department',
      'Present',
      'Late',
      'Absent',
      'Leave',
      'Waiting',
      'Rate %',
      'Hours',
      'OT min',
      ...(mode === 'Payroll preview' ? ['Employee ID', 'OT estimate'] : []),
    ]);
    const groups = new Map<string | number, AttendanceRecord[]>();
    for (const r of rows) {
      const k = trend ? r.workDate : r.employeeId;
      const list = groups.get(k) ?? [];
      list.push(r);
      groups.set(k, list);
    }
    for (const [key, list] of groups) {
      const count = (status: string) => list.filter((r) => r.status === status).length;
      const p = count('Present'),
        l = count('Late'),
        a = count('Absent'),
        w = count('NotCheckedIn'),
        n = p + l + a + w;
      sheet.push([
        trend ? key : list[0].employeeName,
        trend ? list.length : list[0].departmentName,
        p,
        l,
        a,
        count('OnLeave') + list.filter((r) => r.half).length / 2,
        w,
        n ? Math.round(((p + l) * 1000) / n) / 10 : null,
        Number(list.reduce((s, r) => s + (r.workedHours || 0), 0).toFixed(2)),
        list.reduce((s, r) => s + (r.overtimeMinutes || 0), 0),
        ...(mode === 'Payroll preview'
          ? [
              key,
              rate && Number(rate) >= 0
                ? Number(
                    (
                      (list.reduce((s, r) => s + (r.overtimeMinutes || 0), 0) * Number(rate)) /
                      60
                    ).toFixed(2),
                  )
                : null,
            ]
          : []),
      ]);
    }
  } else {
    sheet.push([
      'Employee',
      'Department',
      'Date',
      'Status',
      'In',
      'Out',
      'Hours',
      'Early min',
      'OT min',
      'Half leave',
    ]);
    for (const r of rows.filter((r) =>
      mode === 'Daily detail' || mode === 'Missing'
        ? mode !== 'Missing' || r.missing
        : mode === 'Overtime'
          ? r.overtimeMinutes
          : mode === 'Leave'
            ? r.status === 'OnLeave' || r.half
            : r.status === mode,
    ))
      sheet.push([
        r.employeeName,
        r.departmentName,
        r.workDate,
        r.status,
        formatTime(r.checkInUtc),
        formatTime(r.checkOutUtc),
        r.workedHours,
        r.earlyMinutes,
        r.overtimeMinutes,
        r.half,
      ]);
  }
  return (
    <>
      <PageHeader title="Reports" subtitle={mode + ' · ' + from + ' – ' + to} />
      <div className="no-print mb-4 grid gap-3 sm:grid-cols-3">
        <Select label="Period" value={period} onChange={(e) => setPeriod(e.target.value)}>
          {['Day', 'Week', 'Month', 'Custom'].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </Select>
        {period === 'Month' ? (
          <Input
            label="Month"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        ) : (
          <Input label="From" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        )}
        {period === 'Custom' && (
          <Input label="Through" type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
        )}
        <Select label="Report" value={mode} onChange={(e) => setMode(e.target.value)}>
          {[
            'Summary',
            'Daily detail',
            'Trend',
            'Late',
            'Leave',
            'Overtime',
            'Missing',
            'Payroll preview',
          ].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </Select>
        {mode === 'Payroll preview' && (
          <Input
            label="Overtime rate per hour · estimate only"
            type="number"
            min={0}
            step="any"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
          />
        )}
        <Select label="Department" value={department} onChange={(e) => setDept(e.target.value)}>
          <option value="">All</option>
          {Array.from(new Set(all.map((r) => r.departmentName))).map(
            (v) => v && <option key={v}>{v}</option>,
          )}
        </Select>
        <Select label="Employee" value={person} onChange={(e) => setPerson(e.target.value)}>
          <option value="">All</option>
          {Array.from(employees).map(([id, name]) => (
            <option key={id} value={id}>
              {name} #{id}
            </option>
          ))}
        </Select>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        {['CSV', 'Excel', 'Print / PDF'].map((v, i) => (
          <Button
            key={v}
            variant={i ? 'ghost' : 'primary'}
            disabled={sheet.length < 2}
            onClick={() =>
              i === 2 ? window.print() : download('attendance-' + from, sheet, i === 1)
            }
          >
            {v}
          </Button>
        ))}
      </div>
      <Card>
        {q.isLoading ? (
          <Spinner />
        ) : q.error ? (
          <p role="alert">{apiErrorMessage(q.error)}</p>
        ) : (
          <Table key={[from, to, mode, person, department].join()} sheet={sheet} />
        )}
      </Card>
    </>
  );
}
