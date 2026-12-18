'use client'

import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Avatar, Button, Card, EmptyState, Input, Modal, PageHeader, Select, Spinner,
} from '../../components/ui'
import { apiErrorMessage } from '../../lib/apiClient'
import type { Employee, Role } from '../../types'
import { employeesApi, type EmployeeForm } from './api'

export function EmployeesPage() {
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Employee | 'new' | null>(null)
  const { data, isLoading } = useQuery({
    queryKey: ['employees', search],
    queryFn: () => employeesApi.list(search),
  })

  return (
    <>
      <PageHeader title="Employees" subtitle="HR creates accounts — no public sign-up."
        action={<Button onClick={() => setEditing('new')}>Add employee</Button>} />
      <div className="mb-4 max-w-md">
        <Input label="Search" type="search" placeholder="Name or email"
          value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <Card>
        {isLoading || !data ? <Spinner /> : data.length === 0
          ? <EmptyState message="No employees match your search." />
          : (
            <ul className="divide-y divide-slate-100">
              {data.map((employee) => (
                <li key={employee.id} className="flex items-center gap-3 py-3">
                  <Avatar name={employee.fullName} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">
                      {employee.fullName}
                      {!employee.isActive && (
                        <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500">
                          Inactive
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {employee.position || employee.role} · {employee.departmentName ?? 'No department'}
                      {' '}· {employee.email}
                    </p>
                  </div>
                  <Button variant="ghost" onClick={() => setEditing(employee)}>Edit</Button>
                </li>
              ))}
            </ul>
          )}
      </Card>
      {editing && (
        <EmployeeModal employee={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)} />
      )}
    </>
  )
}

function EmployeeModal({ employee, onClose }: { employee: Employee | null; onClose: () => void }) {
  const queryClient = useQueryClient()
  const departments = useQuery({ queryKey: ['departments'], queryFn: employeesApi.departments })
  const shifts = useQuery({ queryKey: ['shifts'], queryFn: employeesApi.shifts })
  const [form, setForm] = useState<EmployeeForm>({
    fullName: employee?.fullName ?? '',
    email: employee?.email ?? '',
    tempPassword: '',
    role: employee?.role ?? 'Employee',
    position: employee?.position ?? '',
    departmentId: employee?.departmentId ?? null,
    shiftId: employee?.shiftId ?? null,
    isActive: employee?.isActive ?? true,
  })
  const [error, setError] = useState('')
  const set = (patch: Partial<EmployeeForm>) => setForm((f) => ({ ...f, ...patch }))

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['employees'] })
  const save = useMutation({
    mutationFn: () => employee
      ? employeesApi.update(employee.id, form)
      : employeesApi.create(form),
    onSuccess: () => { invalidate(); onClose() },
    onError: (err) => setError(apiErrorMessage(err)),
  })
  const deactivate = useMutation({
    mutationFn: () => employeesApi.deactivate(employee!.id),
    onSuccess: () => { invalidate(); onClose() },
    onError: (err) => setError(apiErrorMessage(err)),
  })

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    save.mutate()
  }

  return (
    <Modal title={employee ? 'Edit employee' : 'Add employee'} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <Input label="Full name" required value={form.fullName}
          onChange={(e) => set({ fullName: e.target.value })} />
        <Input label="Email" type="email" required disabled={!!employee} value={form.email}
          onChange={(e) => set({ email: e.target.value })} />
        {!employee && (
          <Input label="Temporary password" type="text" required minLength={8}
            value={form.tempPassword}
            onChange={(e) => set({ tempPassword: e.target.value })}
            placeholder="Employee changes it after first login" />
        )}
        <div className="grid grid-cols-2 gap-3">
          <Select label="Role" value={form.role}
            onChange={(e) => set({ role: e.target.value as Role })}>
            <option value="Employee">Employee</option>
            <option value="Admin">Admin</option>
          </Select>
          <Input label="Position" value={form.position}
            onChange={(e) => set({ position: e.target.value })} />
          <Select label="Department" value={form.departmentId ?? ''}
            onChange={(e) => set({ departmentId: e.target.value ? Number(e.target.value) : null })}>
            <option value="">No department</option>
            {departments.data?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
          <Select label="Shift" value={form.shiftId ?? ''}
            onChange={(e) => set({ shiftId: e.target.value ? Number(e.target.value) : null })}>
            <option value="">No shift</option>
            {shifts.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.startTime}–{s.endTime})
              </option>
            ))}
          </Select>
        </div>
        {employee && (
          <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-slate-700">
            <input type="checkbox" className="h-5 w-5 accent-[#2563eb]"
              checked={form.isActive}
              onChange={(e) => set({ isActive: e.target.checked })} />
            Active account
          </label>
        )}
        {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</p>}
        <div className="flex gap-2">
          {employee?.isActive && (
            <Button type="button" variant="danger" disabled={deactivate.isPending}
              onClick={() => deactivate.mutate()}>
              Deactivate
            </Button>
          )}
          <Button type="button" variant="ghost" className="flex-1" onClick={onClose}>Cancel</Button>
          <Button type="submit" className="flex-1" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : employee ? 'Save changes' : 'Create account'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
