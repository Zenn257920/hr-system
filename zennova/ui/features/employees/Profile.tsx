'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Avatar, Input, Modal, Spinner } from '../../components/ui';
import { Table } from '../../components/ui/Table';
import { apiClient, apiErrorMessage } from '../../lib/apiClient';
import { formatTime, todayMonth } from '../../lib/format';
import type { AttendanceRecord, Employee, LeaveRequest } from '../../types';
type History = {
  attendance: AttendanceRecord[];
  leave: LeaveRequest[];
  allowances: Record<string, number | null>;
};
export function Profile({ employee: e, close }: { employee: Employee; close: () => void }) {
  const [month, setMonth] = useState(todayMonth());
  const { data, error } = useQuery({
    queryKey: ['employees', e.id, 'history', month],
    queryFn: () =>
      apiClient
        .get<History>('/api/employees/' + e.id + '/history', { params: { month } })
        .then((r) => r.data),
  });
  return (
    <Modal title={e.fullName + ' #' + e.id} onClose={close}>
      <div className="mb-4 flex gap-3 text-sm">
        <Avatar name={e.fullName} />
        <div>
          {e.position} · {e.departmentName} · {e.isActive ? 'Active' : 'Inactive'}
          <br />
          {e.email}
          <br />
          {e.shiftName ?? 'Company schedule'} · {e.joined || 'Account creation'} –{' '}
          {e.ended || 'Ongoing'}
        </div>
      </div>
      <Input
        label="Attendance month"
        type="month"
        value={month}
        onChange={(event) => setMonth(event.target.value)}
      />
      {error ? (
        <p role="alert">{apiErrorMessage(error)}</p>
      ) : !data ? (
        <Spinner />
      ) : (
        <>
          <details className="my-3">
            <summary className="cursor-pointer py-3 font-semibold">Attendance history</summary>
            <Table
              sheet={[
                ['Day', 'Status', 'In', 'Out'],
                ...data.attendance.map((r) => [
                  r.workDate,
                  r.status,
                  formatTime(r.checkInUtc),
                  formatTime(r.checkOutUtc),
                ]),
              ]}
            />
          </details>
          <h2>Leave balance</h2>
          {Object.entries(data.allowances).map(([name, cap]) => {
            const rows = data.leave.filter((r) => r.status === 'Approved' && r.type === name);
            const used = rows.reduce((sum, r) => sum + (r.units ?? 0), 0);
            return (
              <p key={name} className="text-sm">
                {name} ·{' '}
                {rows.some((r) => r.units == null)
                  ? 'Needs reconciliation'
                  : cap === null
                    ? used + ' used'
                    : cap - used + ' left'}
              </p>
            );
          })}
          <Table
            sheet={[
              ['From', 'To', 'Type', 'Days', 'Status'],
              ...data.leave.map((r) => [r.startDate, r.endDate, r.type, r.units, r.status]),
            ]}
          />
        </>
      )}
    </Modal>
  );
}
