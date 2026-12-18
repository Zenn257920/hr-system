'use client';

import { Notifications } from './Notifications';
import { Calendar } from '../../components/ui/Calendar';
import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Select,
  Spinner,
  StatusPill,
} from '../../components/ui';
import { apiClient, apiErrorMessage } from '../../lib/apiClient';
import { formatDate } from '../../lib/format';
import type { LeaveRequest, LeaveStatus, LeaveType } from '../../types';
import { leaveApi } from './api';

/** One leave row rendering for both admin and employee lists. */
function LeaveList({
  rows,
  onReview,
}: {
  rows: LeaveRequest[];
  onReview?: (id: number, decision: 'approve' | 'reject') => void;
}) {
  const client = useQueryClient();
  const [day, setDay] = useState('');
  const cancel = useMutation({
    mutationFn: (id: number) => apiClient.post('/api/leave/cancel?id=' + id),
    onSuccess: () => client.invalidateQueries(),
  });
  if (rows.length === 0) return <EmptyState message="No leave requests here." />;
  return (
    <>
      <Calendar
        onSelect={setDay}
        summary={(day) =>
          rows
            .filter((r) => r.startDate <= day && r.endDate >= day)
            .map((r) => r.employeeName + ' · ' + r.status)
            .join(', ')
        }
      />
      <Input
        type="date"
        label="Leave calendar · filter by day"
        value={day}
        onChange={(e) => setDay(e.target.value)}
      />
      {cancel.error && <p role="alert">{apiErrorMessage(cancel.error)}</p>}
      <ul className="divide-y divide-slate-100">
        {rows
          .filter((r) => !day || (r.startDate <= day && r.endDate >= day))
          .map((leave) => (
            <li key={leave.id} className="flex flex-wrap items-center gap-3 py-3">
              <Avatar name={leave.employeeName} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900">
                  {leave.employeeName} · {leave.type} leave {leave.half} · {leave.units ?? '—'} days{' '}
                  {leave.decision && ' · ' + leave.decision}
                </p>
                <p className="text-xs text-slate-500">
                  {formatDate(leave.startDate)} – {formatDate(leave.endDate)}
                  {leave.reason && ` · ${leave.reason}`}
                </p>
              </div>
              <StatusPill status={leave.status} />
              {!onReview && ['Pending', 'Approved'].includes(leave.status) && (
                <Button
                  disabled={cancel.isPending}
                  variant="ghost"
                  onClick={() => confirm('Cancel leave?') && cancel.mutate(leave.id)}
                >
                  Cancel
                </Button>
              )}
              {onReview && leave.status === 'Pending' && (
                <div className="flex gap-2">
                  <Button onClick={() => onReview(leave.id, 'approve')}>Approve</Button>
                  <Button variant="ghost" onClick={() => onReview(leave.id, 'reject')}>
                    Reject
                  </Button>
                </div>
              )}
            </li>
          ))}
      </ul>
    </>
  );
}

export function AdminLeavePage() {
  const [status, setStatus] = useState<'All' | LeaveStatus>('Pending');
  const queryClient = useQueryClient();
  const {
    data,
    isLoading,
    error: loadError,
  } = useQuery({
    queryKey: ['leave', 'admin', status],
    queryFn: () => leaveApi.list(status === 'All' ? undefined : status),
  });
  const review = useMutation({
    mutationFn: ({ id, decision }: { id: number; decision: 'approve' | 'reject' }) =>
      leaveApi.review(id, decision, prompt('Reason for decision') || ''),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leave'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['attendance'] });
    },
  });

  return (
    <>
      <PageHeader title="Leave requests" subtitle="Approve or reject employee leave." />
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {(['Pending', 'Approved', 'Rejected', 'Cancelled', 'All'] as const).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setStatus(option)}
            aria-pressed={status === option}
            className={`min-h-11 cursor-pointer rounded-full px-4 py-2 text-sm font-semibold transition ${
              status === option
                ? 'bg-primary text-white'
                : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
            }`}
          >
            {option}
          </button>
        ))}
      </div>
      <Card>
        {loadError ? (
          <p role="alert">{apiErrorMessage(loadError)}</p>
        ) : isLoading || !data ? (
          <Spinner />
        ) : (
          <>
            {review.error && <p role="alert">{apiErrorMessage(review.error)}</p>}
            <LeaveList
              rows={data}
              onReview={(id, decision) => !review.isPending && review.mutate({ id, decision })}
            />
          </>
        )}
      </Card>
    </>
  );
}

export function MyLeavePage() {
  const queryClient = useQueryClient();
  const {
    data,
    isLoading,
    error: loadError,
  } = useQuery({ queryKey: ['leave', 'me'], queryFn: leaveApi.mine, refetchInterval: 30000 });
  const policy = useQuery({
    queryKey: ['rules'],
    queryFn: () =>
      apiClient
        .get<{ allowances: Record<string, number | null> }>('/api/settings')
        .then((r) => r.data),
  });
  const [form, setForm] = useState({
    half: '',
    startDate: '',
    endDate: '',
    type: 'Annual' as LeaveType,
    reason: '',
  });
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const create = useMutation({
    mutationFn: () => leaveApi.create(form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leave', 'me'] });
      setForm({ half: '', startDate: '', endDate: '', type: 'Annual', reason: '' });
      setDone(true);
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setDone(false);
    create.mutate();
  }

  return (
    <>
      <PageHeader title="Leave" subtitle="Request leave and track its status." />
      <Notifications rows={data} />
      <div className="mb-4 flex flex-wrap gap-4 text-sm">
        {Object.entries(policy.data?.allowances ?? {}).map(([k, cap]) => {
          if (!data || data.some((r) => r.status === 'Approved' && r.type === k && r.units == null))
            return <span key={k}>{k} · Balance unavailable</span>;
          const used =
            data
              ?.filter((r) => r.status === 'Approved' && r.type === k)
              .reduce((sum, r) => sum + (r.units || 0), 0) ?? 0;
          return (
            <span key={k}>
              {k} · {cap === null ? used + ' used' : cap - used + ' remaining'}
            </span>
          );
        })}
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <h2 className="mb-4 font-bold text-slate-900">New request</h2>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Start date"
                type="date"
                required
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              />
              <Input
                label="End date"
                type="date"
                required
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              />
            </div>
            <Select
              label="Type"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as LeaveType })}
            >
              {Object.keys(policy.data?.allowances ?? {}).map((k) => (
                <option key={k} value={k}>
                  {k === 'Sick' ? 'Medical (Sick)' : k}
                </option>
              ))}
            </Select>
            <Select
              label="Duration"
              value={form.half}
              onChange={(e) => setForm({ ...form, half: e.target.value })}
            >
              <option value="">Full days</option>
              <option value="AM">First half</option>
              <option value="PM">Second half</option>
            </Select>
            <Input
              label="Reason"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="Optional"
            />
            {error && (
              <p
                role="alert"
                className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
              >
                {error}
              </p>
            )}
            {done && (
              <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">
                Request sent. HR will review it.
              </p>
            )}
            <Button type="submit" className="w-full" disabled={create.isPending}>
              {create.isPending ? 'Sending…' : 'Send request'}
            </Button>
          </form>
        </Card>
        <Card className="lg:col-span-3">
          <h2 className="mb-2 font-bold text-slate-900">My requests</h2>
          {loadError ? (
            <p role="alert">{apiErrorMessage(loadError)}</p>
          ) : isLoading || !data ? (
            <Spinner />
          ) : (
            <LeaveList rows={data} />
          )}
        </Card>
      </div>
    </>
  );
}
