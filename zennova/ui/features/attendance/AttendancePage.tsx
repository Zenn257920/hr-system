'use client';

import { Calendar } from '../../components/ui/Calendar';
import { Corrections } from './Corrections';
import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, Input, Modal, PageHeader, Select, Spinner } from '../../components/ui';
import { apiErrorMessage } from '../../lib/apiClient';
import type { AttendanceRecord, AttendanceStatus } from '../../types';
import { AttendanceTable, StatusFilterPills } from './AttendanceTable';
import { attendanceApi } from './api';

import { yangonToday, localTime, instant, timeToMinutes, zone } from '@/lib/time';
const toLocalInput = (v: string | null) => (v ? localTime(new Date(v)) : '');
const toUTC = (v: string) =>
  new Date(instant(v.slice(0, 10), timeToMinutes(v.slice(11)))).toISOString();
export function AttendancePage() {
  const [date, setDate] = useState(() => yangonToday());
  const [status, setStatus] = useState(() =>
    typeof window === 'undefined'
      ? 'All'
      : new URLSearchParams(location.search).get('status') || 'All',
  );
  const [correcting, setCorrecting] = useState<AttendanceRecord | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['attendance', date, status],
    refetchInterval: 30000,
    enabled: !!date,
    queryFn: () =>
      attendanceApi.byDate(date, status === 'All' ? undefined : (status as AttendanceStatus)),
  });

  return (
    <>
      <PageHeader title="Attendance" subtitle={'Scheduled attendance · ' + zone} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Input
          label="Date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-auto"
        />
        <StatusFilterPills value={status} onChange={setStatus} />
      </div>
      <Card>
        <Calendar summary={(d) => (d === date ? 'Selected day' : '')} onSelect={setDate} />
        {error ? (
          <p role="alert">{apiErrorMessage(error)}</p>
        ) : !date ? (
          'Select a date'
        ) : isLoading || !data ? (
          <Spinner />
        ) : (
          <AttendanceTable rows={data} onCorrect={setCorrecting} />
        )}
      </Card>
      <Corrections
        select={(d) => {
          setDate(d);
          setStatus('All');
        }}
      />
      {correcting && <CorrectModal record={correcting} onClose={() => setCorrecting(null)} />}
    </>
  );
}

function CorrectModal({ record, onClose }: { record: AttendanceRecord; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [checkIn, setCheckIn] = useState(toLocalInput(record.checkInUtc));
  const [checkOut, setCheckOut] = useState(toLocalInput(record.checkOutUtc));
  const [status, setStatus] = useState<AttendanceStatus>(record.id ? record.status : 'Present');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: () =>
      attendanceApi.correct(record.id, {
        employeeId: record.employeeId,
        workDate: record.workDate,
        checkInUtc: checkIn ? toUTC(checkIn) : undefined,
        checkOutUtc: checkOut ? toUTC(checkOut) : undefined,
        status,
        reason,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      onClose();
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    mutation.mutate();
  }

  return (
    <Modal title={`Correct — ${record.employeeName}`} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <Input
          label="Check-in"
          type="datetime-local"
          value={checkIn}
          onChange={(e) => setCheckIn(e.target.value)}
        />
        <Input
          label="Check-out"
          type="datetime-local"
          value={checkOut}
          onChange={(e) => setCheckOut(e.target.value)}
        />
        <Select
          label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value as AttendanceStatus)}
        >
          <option value="Present">Present</option>
          <option value="Late">Late</option>
          <option value="Absent">Absent</option>
          <option value="OnLeave">On Leave</option>
        </Select>
        <Input
          label="Reason (saved to audit log)"
          required
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Forgot to check out"
        />
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
          >
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <Button type="button" variant="ghost" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving…' : 'Save correction'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
