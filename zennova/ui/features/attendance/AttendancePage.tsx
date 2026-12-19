'use client';

import { useSearchParams } from 'next/navigation';
import type { Policy } from '@/lib/schedule';
import { Calendar } from '../../components/ui/Calendar';
import { Corrections } from './Corrections';
import { useEffect, useState, type FormEvent } from 'react';
import { usePrefs } from '../../components/Preferences';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  EmptyState,
  Button,
  Card,
  Input,
  Modal,
  PageHeader,
  Select,
  Spinner,
} from '../../components/ui';
import { apiClient, apiErrorMessage } from '../../lib/apiClient';
import type { AttendanceRecord, AttendanceStatus } from '../../types';
import { AttendanceTable, StatusFilterPills, STATUS_FILTERS } from './AttendanceTable';
import { attendanceApi } from './api';

import { yangonToday, localTime, instant, timeToMinutes, zone } from '@/lib/time';
const toLocalInput = (v: string | null) => (v ? localTime(new Date(v)) : '');
const toUTC = (v: string) =>
  new Date(instant(v.slice(0, 10), timeToMinutes(v.slice(11)))).toISOString();
export function AttendancePage() {
  const [date, setDate] = useState(() => yangonToday());
  const queryStatus = useSearchParams().get('status');
  const requested = STATUS_FILTERS.find((s) => s === queryStatus) ?? 'All';
  const [status, setStatus] = useState<string>(requested);
  useEffect(() => setStatus(requested), [requested]);
  const [correcting, setCorrecting] = useState<AttendanceRecord | null>(null);
  const [search, setSearch] = useState('');
  const [view, setView] = useState<'table' | 'cards'>('table');
  const { t } = usePrefs();
  useEffect(() => {
    if (localStorage.attendanceView === 'cards') setView('cards');
  }, []);
  const chooseView = (v: 'table' | 'cards') => {
    setView(v);
    localStorage.attendanceView = v;
  };

  const { data, isLoading, error } = useQuery({
    queryKey: ['attendance', date, status],
    refetchInterval: 30000,
    enabled: !!date,
    queryFn: () =>
      attendanceApi.byDate(date, status === 'All' ? undefined : (status as AttendanceStatus)),
  });

  const rules = useQuery({
    queryKey: ['attendance-policy'],
    enabled: data?.length === 0 && status === 'All',
    queryFn: () => apiClient.get<{ policy: Policy }>('/api/settings').then((r) => r.data.policy),
  });
  const holiday = rules.data?.holidays[date];
  const dayOff = rules.data && !rules.data.days.includes(new Date(date + 'T00:00Z').getUTCDay());
  const filtered = (data ?? []).filter((r) =>
    `${r.employeeName} ${r.departmentName ?? ''}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );

  return (
    <>
      <PageHeader title={t('Attendance')} subtitle={t('Scheduled attendance') + ' · ' + zone} />
      <Card className="mb-4">
        <div className="flex flex-wrap items-end gap-3">
          <Input
            label="Date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-auto"
          />
          <div className="min-w-48 flex-1">
            <Input
              label="Search"
              type="search"
              placeholder={t('Search name or department')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div
            className="flex rounded-[9px] ring-1 ring-slate-200"
            role="group"
            aria-label={t('View')}
          >
            {(['table', 'cards'] as const).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => chooseView(v)}
                className={`min-h-11 cursor-pointer px-4 text-sm font-semibold capitalize first:rounded-l-[9px] last:rounded-r-[9px] ${
                  view === v ? 'bg-primary text-white' : 'bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {t(v === 'table' ? 'Table' : 'Cards')}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3">
          <StatusFilterPills value={status} onChange={setStatus} />
        </div>
        {data && (
          <p className="mt-3 text-sm text-slate-500" aria-live="polite">
            {filtered.length} / {data.length}
          </p>
        )}
      </Card>
      <Card>
        <Calendar summary={(d) => (d === date ? t('Selected day') : '')} onSelect={setDate} />
        {error ? (
          <p role="alert">{t(apiErrorMessage(error))}</p>
        ) : !date ? (
          t('Select a date')
        ) : isLoading || !data ? (
          <Spinner />
        ) : !filtered.length ? (
          <EmptyState
            message={
              data.length && search.trim()
                ? t('No employees match your search.')
                : status !== 'All'
                  ? t('No attendance records match these filters.')
                  : holiday
                    ? t('Office closed for {name}.').replace('{name}', () => holiday)
                    : date > yangonToday()
                      ? t('Attendance has not started for this date.')
                      : dayOff && date === yangonToday()
                        ? t('Today is a non-working day.')
                        : t('No employees are scheduled for this date.')
            }
          />
        ) : (
          <AttendanceTable rows={filtered} onCorrect={setCorrecting} view={view} />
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
  const { t } = usePrefs();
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
    <Modal title={`${t('Correct')} — ${record.employeeName}`} onClose={onClose}>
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
          <option value="Present">{t('Present')}</option>
          <option value="Late">{t('Late')}</option>
          <option value="Absent">{t('Absent')}</option>
          <option value="OnLeave">{t('On Leave')}</option>
        </Select>
        <Input
          label="Reason (saved to audit log)"
          required
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={t('Forgot to check out')}
        />
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
          >
            {t(error)}
          </p>
        )}
        <div className="flex gap-2">
          <Button type="button" variant="ghost" className="flex-1" onClick={onClose}>
            {t('Cancel')}{' '}
          </Button>
          <Button type="submit" className="flex-1" disabled={mutation.isPending}>
            {t(mutation.isPending ? 'Saving…' : 'Save correction')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
