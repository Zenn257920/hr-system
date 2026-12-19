'use client';
import { usePrefs } from '@/ui/components/Preferences';

import { useSearchParams } from 'next/navigation';
import { Profile } from './Profile';
import { Import } from './Import';
import { Pagination } from '../../components/ui/Table';
import { download } from '../../lib/export';
import { yangonToday } from '@/lib/time';
import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Select,
  Spinner,
} from '../../components/ui';
import { apiErrorMessage } from '../../lib/apiClient';
import type { Employee, Role } from '../../types';
import { employeesApi, type EmployeeForm } from './api';

export function EmployeesPage() {
  const { t } = usePrefs();
  const params = useSearchParams();
  const [active, filter] = useState(params.has('active') ? 'Active' : 'All');
  const [profile, showProfile] = useState<Employee | null>(null);
  const [page, setPage] = useState(0);
  const [sort, sortBy] = useState<'fullName' | 'position' | 'email'>('fullName');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Employee | 'new' | null>(params.has('add') ? 'new' : null);
  const { data, isLoading, error } = useQuery({
    queryKey: ['employees', search],
    queryFn: () => employeesApi.list(search),
  });

  const rows = (data ?? [])
    .filter(
      (e) =>
        active === 'All' ||
        (active === 'Active' ? e.isActive && e.role === 'Employee' : !e.isActive),
    )
    .sort((a, b) => a[sort].localeCompare(b[sort]));
  const current = Math.min(page, Math.max(0, Math.ceil(rows.length / 20) - 1));
  return (
    <>
      <PageHeader
        title={t('Employees')}
        subtitle={t('HR creates accounts — no public sign-up.')}
        action={<Button onClick={() => setEditing('new')}>{t('Add employee')}</Button>}
      />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Input
          label="Search"
          type="search"
          placeholder={t('Name or email')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Select label="Status" value={active} onChange={(e) => filter(e.target.value)}>
          {['All', 'Active', 'Inactive'].map((v) => (
            <option key={v} value={v}>
              {t(v)}
            </option>
          ))}
        </Select>
        <Select label="Sort" value={sort} onChange={(e) => sortBy(e.target.value as typeof sort)}>
          <option value="fullName">{t('Name')}</option>
          <option value="email">{t('Email')}</option>
          <option value="position">{t('Position')}</option>
        </Select>
        <Button
          variant="ghost"
          onClick={() =>
            download('employees', [
              [
                'ID',
                'Employee',
                'Email',
                'Department',
                'Position',
                'Joined',
                'Ended',
                'Shift',
                'Active',
              ],
              ...rows.map((e) => [
                e.id,
                e.fullName,
                e.email,
                e.departmentName,
                e.position,
                e.joined,
                e.ended,
                e.shiftName,
                String(e.isActive),
              ]),
            ])
          }
        >
          {t('CSV')}{' '}
        </Button>
        <Import />
      </div>
      <Pagination page={current} set={setPage} count={Math.ceil(rows.length / 20)} />
      <Card>
        {error ? (
          <p role="alert">{t(apiErrorMessage(error))}</p>
        ) : isLoading || !data ? (
          <Spinner />
        ) : rows.length === 0 ? (
          <EmptyState
            message={t(
              search.trim()
                ? 'No employees match your search.'
                : active === 'All'
                  ? 'No employees yet.'
                  : 'No employees match these filters.',
            )}
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.slice(current * 20, current * 20 + 20).map((employee) => (
              <li
                key={employee.id}
                className="flex cursor-pointer items-center gap-3 py-3"
                onClick={() => showProfile(employee)}
              >
                <Avatar name={employee.fullName} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-slate-900">
                    <button
                      type="button"
                      className="min-h-11 text-left text-primary"
                      onClick={() => showProfile(employee)}
                    >
                      {employee.fullName} #{employee.id}
                    </button>
                    {!employee.isActive && (
                      <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500">
                        {t('Inactive')}{' '}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500">
                    {employee.position || t(employee.role)} ·{' '}
                    {employee.departmentName ?? t('No department')} · {employee.email} ·{' '}
                    {employee.shiftName}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setEditing(employee);
                  }}
                >
                  {t('Edit')}{' '}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {profile && (
        <Profile
          employee={profile}
          close={() => showProfile(null)}
          onEdit={() => {
            setEditing(profile);
            showProfile(null);
          }}
        />
      )}
      {editing && (
        <EmployeeModal
          employee={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}

function EmployeeModal({ employee, onClose }: { employee: Employee | null; onClose: () => void }) {
  const { t } = usePrefs();
  const queryClient = useQueryClient();
  const departments = useQuery({ queryKey: ['departments'], queryFn: employeesApi.departments });
  const shifts = useQuery({ queryKey: ['shifts'], queryFn: employeesApi.shifts });
  const [form, setForm] = useState<EmployeeForm>({
    joined: employee?.joined ?? (employee ? '' : yangonToday()),
    ended: employee?.ended ?? '',
    fullName: employee?.fullName ?? '',
    email: employee?.email ?? '',
    tempPassword: '',
    role: employee?.role ?? 'Employee',
    position: employee?.position ?? '',
    departmentId: employee?.departmentId ?? null,
    shiftId: employee?.shiftId ?? null,
    isActive: employee?.isActive ?? true,
    isTeamLeader: employee?.isTeamLeader ?? false,
  });
  const [error, setError] = useState('');
  const set = (patch: Partial<EmployeeForm>) => setForm((f) => ({ ...f, ...patch }));

  const invalidate = () => queryClient.invalidateQueries();
  const save = useMutation({
    mutationFn: () =>
      employee ? employeesApi.update(employee.id, form) : employeesApi.create(form),
    onSuccess: () => {
      invalidate();
      onClose();
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });
  const deactivate = useMutation({
    mutationFn: () => employeesApi.deactivate(employee!.id),
    onSuccess: () => {
      invalidate();
      onClose();
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <Modal title={t(employee ? 'Edit employee' : 'Add employee')} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500">
          {t('Account')}
        </h3>
        <Input
          label="Full name"
          required
          value={form.fullName}
          onChange={(e) => set({ fullName: e.target.value })}
        />
        <Input
          label="Email"
          type="email"
          required
          disabled={!!employee}
          value={form.email}
          onChange={(e) => set({ email: e.target.value })}
        />
        {!employee && (
          <Input
            label="Temporary password"
            type="password"
            required
            minLength={8}
            value={form.tempPassword}
            onChange={(e) => set({ tempPassword: e.target.value })}
            placeholder={t('Employee changes it after first login')}
          />
        )}
        <h3 className="pt-2 text-xs font-bold uppercase tracking-widest text-slate-500">
          {t('Work')}
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Joining date"
            type="date"
            value={form.joined}
            onChange={(e) => set({ joined: e.target.value })}
          />
          <Input
            label="Last day"
            type="date"
            value={form.ended}
            onChange={(e) => set({ ended: e.target.value })}
          />
          <Select
            label="Role"
            value={form.role}
            onChange={(e) => set({ role: e.target.value as Role })}
          >
            <option value="Employee">{t('Employee')}</option>
            <option value="Admin">{t('Admin')}</option>
            <option value="Display">{t('Display (QR kiosk only)')}</option>
          </Select>
          <Input
            label="Position"
            value={form.position}
            onChange={(e) => set({ position: e.target.value })}
          />
          <Select
            label="Department"
            value={form.departmentId ?? ''}
            onChange={(e) => set({ departmentId: e.target.value ? Number(e.target.value) : null })}
          >
            <option value="">{t('No department')}</option>
            {departments.data?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
          <Select
            label="Shift"
            value={form.shiftId ?? ''}
            onChange={(e) => set({ shiftId: e.target.value ? Number(e.target.value) : null })}
          >
            <option value="">{t('No shift')}</option>
            {shifts.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.startTime}–{s.endTime})
              </option>
            ))}
          </Select>
        </div>
        {form.role === 'Employee' && (
          <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              className="h-5 w-5 accent-[#2563eb]"
              checked={form.isTeamLeader}
              onChange={(e) => set({ isTeamLeader: e.target.checked })}
            />
            {t('Team Leader')}
          </label>
        )}
        {employee && (
          <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              className="h-5 w-5 accent-[#2563eb]"
              checked={form.isActive}
              onChange={(e) => set({ isActive: e.target.checked })}
            />
            {t('Active account')}{' '}
          </label>
        )}
        {error && (
          <p
            role="alert"
            className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
          >
            {t(error)}
          </p>
        )}
        <div className="flex gap-2">
          {employee?.isActive && (
            <Button
              type="button"
              variant="danger"
              disabled={deactivate.isPending}
              onClick={() =>
                confirm(t('Deactivate this account? History will be kept.')) && deactivate.mutate()
              }
            >
              {t('Deactivate')}{' '}
            </Button>
          )}
          <Button type="button" variant="ghost" className="flex-1" onClick={onClose}>
            {t('Cancel')}{' '}
          </Button>
          <Button type="submit" className="flex-1" disabled={save.isPending}>
            {t(save.isPending ? 'Saving…' : employee ? 'Save changes' : 'Create account')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
