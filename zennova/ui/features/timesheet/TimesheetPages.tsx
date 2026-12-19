'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Avatar, Button, Card, EmptyState, Input, Modal, PageHeader, Select, Spinner,
} from '../../components/ui';
import { usePrefs } from '../../components/Preferences';
import { apiErrorMessage } from '../../lib/apiClient';
import { download } from '../../lib/export';
import { employeesApi } from '../employees/api';
import { timesheetApi, type ProjectForm, type TaskForm } from './api';
import type { Project, Task, TaskStatus } from '../../types';

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Yangon' });
const TASK_STATUSES: TaskStatus[] = ['Pending', 'In Progress', 'Done'];
const pill: Record<string, string> = {
  Pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  'In Progress': 'bg-blue-50 text-blue-700 ring-blue-200',
  Done: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Active: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Completed: 'bg-blue-50 text-blue-700 ring-blue-200',
  Archived: 'bg-slate-100 text-slate-600 ring-slate-200',
};
function Pill({ value }: { value: string }) {
  const { t } = usePrefs();
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${pill[value] ?? pill.Pending}`}>
      {t(value)}
    </span>
  );
}
function ErrorNote({ error }: { error: unknown }) {
  return error ? <p role="alert" className="mb-3 text-sm text-red-600">{apiErrorMessage(error)}</p> : null;
}
function TextArea({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const { t } = usePrefs();
  return (
    <label className="block text-sm font-medium text-slate-700">
      {t(label)}
      <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={3}
        className="mt-1 w-full rounded-[9px] border border-slate-200 bg-white px-3 py-2 text-base text-slate-900" />
    </label>
  );
}

// --- Projects (admin) --------------------------------------------------------
export function ProjectsPage() {
  const { t } = usePrefs();
  const client = useQueryClient();
  const [editing, setEditing] = useState<Project | 'new' | null>(null);
  const { data, isLoading, error } = useQuery({ queryKey: ['projects'], queryFn: timesheetApi.projects });
  return (
    <>
      <PageHeader title="Projects" subtitle={t('Projects, tasks and logged hours')}
        action={<Button onClick={() => setEditing('new')}>New project</Button>} />
      <ErrorNote error={error} />
      {isLoading ? <Spinner /> : !data?.length ? <EmptyState message={t('No projects yet.')} /> : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((p) => (
            <Card key={p.id}>
              <div className="flex items-start justify-between gap-2">
                <h2 className="min-w-0 font-semibold text-slate-900">{p.name}</h2>
                <Pill value={p.status} />
              </div>
              {p.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{p.description}</p>}
              <p className="mt-3 text-sm tabular-nums text-slate-600">
                {p.doneCount}/{p.taskCount} {t('tasks done')} · {p.loggedHours}h {t('logged')}
              </p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full bg-primary" style={{ width: `${p.taskCount ? (p.doneCount / p.taskCount) * 100 : 0}%` }} />
              </div>
              <Button variant="ghost" className="mt-3" onClick={() => setEditing(p)}>Edit</Button>
            </Card>
          ))}
        </div>
      )}
      {editing && (
        <ProjectModal project={editing === 'new' ? null : editing} onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); client.invalidateQueries(); }} />
      )}
    </>
  );
}

function ProjectModal({ project, onClose, onSaved }: { project: Project | null; onClose: () => void; onSaved: () => void }) {
  const { t } = usePrefs();
  const [form, setForm] = useState<ProjectForm>({
    name: project?.name ?? '', description: project?.description ?? '', status: project?.status ?? 'Active',
  });
  const save = useMutation({
    mutationFn: () => (project ? timesheetApi.updateProject(project.id, form) : timesheetApi.createProject(form)),
    onSuccess: onSaved,
  });
  return (
    <Modal title={t(project ? 'Edit project' : 'New project')} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate(); }}>
        <Input label="Project name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <TextArea label="Description" value={form.description} onChange={(v) => setForm({ ...form, description: v })} />
        <Select label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
          {['Active', 'Completed', 'Archived'].map((s) => <option key={s} value={s}>{t(s)}</option>)}
        </Select>
        <ErrorNote error={save.error} />
        <Button type="submit" disabled={save.isPending} className="w-full">Save changes</Button>
      </form>
    </Modal>
  );
}

// --- Tasks -------------------------------------------------------------------
export function TasksPage({ admin }: { admin: boolean }) {
  const { t } = usePrefs();
  const client = useQueryClient();
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState<Task | 'new' | null>(null);
  const [logging, setLogging] = useState<Task | null>(null);
  const { data, isLoading, error } = useQuery({
    queryKey: ['tasks', status],
    queryFn: () => timesheetApi.tasks({ status: status || undefined }),
  });
  const setTaskStatus = useMutation({
    mutationFn: ({ id, status: s }: { id: number; status: TaskStatus }) =>
      timesheetApi.updateTask(id, { status: s }),
    onSuccess: () => client.invalidateQueries(),
  });
  const remove = useMutation({
    mutationFn: (id: number) => timesheetApi.deleteTask(id),
    onSuccess: () => client.invalidateQueries(),
  });
  return (
    <>
      <PageHeader title={admin ? 'Tasks' : 'My tasks'}
        subtitle={t(admin ? 'Assign tasks and track progress' : 'Your assigned tasks')}
        action={admin ? <Button onClick={() => setEditing('new')}>Assign task</Button> : undefined} />
      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Status">
        {['', ...TASK_STATUSES].map((s) => (
          <button key={s || 'All'} type="button" role="tab" aria-selected={status === s}
            onClick={() => setStatus(s)}
            className={`min-h-11 rounded-full px-4 text-sm font-semibold ring-1 ${status === s ? 'bg-primary text-white ring-primary' : 'bg-white text-slate-600 ring-slate-200'}`}>
            {t(s || 'All')}
          </button>
        ))}
      </div>
      <ErrorNote error={error ?? setTaskStatus.error ?? remove.error} />
      {isLoading ? <Spinner /> : !data?.length ? <EmptyState message={t('No tasks here.')} /> : (
        <Card className="!p-0">
          <ul className="divide-y divide-slate-100">
            {data.map((task) => (
              <li key={task.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                {admin && <Avatar name={task.assigneeName} />}
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900">{task.title}</p>
                  <p className="text-xs tabular-nums text-slate-500">
                    {task.projectName}
                    {admin && ` · ${task.assigneeName}`}
                    {task.deadline && ` · ${t('Deadline')} ${task.deadline}`}
                    {` · ${task.loggedHours}h / ${task.estimatedHours}h`}
                  </p>
                  {task.description && <p className="mt-0.5 line-clamp-1 text-sm text-slate-500">{task.description}</p>}
                </div>
                <Pill value={task.status} />
                <Select label="Status" aria-label={`${t('Status')}: ${task.title}`} value={task.status}
                  onChange={(e) => setTaskStatus.mutate({ id: task.id, status: e.target.value as TaskStatus })}>
                  {TASK_STATUSES.map((s) => <option key={s} value={s}>{t(s)}</option>)}
                </Select>
                <Button variant="ghost" onClick={() => setLogging(task)}>Log hours</Button>
                {admin && <Button variant="ghost" onClick={() => setEditing(task)}>Edit</Button>}
                {admin && (
                  <Button variant="danger" onClick={() => confirm(t('Delete this task?')) && remove.mutate(task.id)}>
                    Delete
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {editing && admin && (
        <TaskModal task={editing === 'new' ? null : editing} onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); client.invalidateQueries(); }} />
      )}
      {logging && (
        <LogModal task={logging} onClose={() => setLogging(null)}
          onSaved={() => client.invalidateQueries()} />
      )}
    </>
  );
}

function TaskModal({ task, onClose, onSaved }: { task: Task | null; onClose: () => void; onSaved: () => void }) {
  const { t } = usePrefs();
  const projects = useQuery({ queryKey: ['projects'], queryFn: timesheetApi.projects });
  const employees = useQuery({ queryKey: ['employees', 'assign'], queryFn: () => employeesApi.list('') });
  const [form, setForm] = useState<TaskForm>({
    projectId: task?.projectId ?? 0, title: task?.title ?? '', description: task?.description ?? '',
    assigneeId: task?.assigneeId ?? 0, status: task?.status ?? 'Pending',
    deadline: task?.deadline ?? null, estimatedHours: task?.estimatedHours ?? 0,
  });
  const save = useMutation({
    mutationFn: () => (task ? timesheetApi.updateTask(task.id, form) : timesheetApi.createTask(form)),
    onSuccess: onSaved,
  });
  const assignees = (employees.data ?? []).filter((e) => e.isActive && e.role !== 'Display');
  return (
    <Modal title={t(task ? 'Edit task' : 'Assign task')} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate(); }}>
        <Input label="Task name" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <Select label="Project" required value={form.projectId || ''}
          onChange={(e) => setForm({ ...form, projectId: Number(e.target.value) })}>
          <option value="" disabled>{t('Select project')}</option>
          {(projects.data ?? []).filter((p) => p.status !== 'Archived' || p.id === form.projectId)
            .map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
        <Select label="Employee" required value={form.assigneeId || ''}
          onChange={(e) => setForm({ ...form, assigneeId: Number(e.target.value) })}>
          <option value="" disabled>{t('Select employee')}</option>
          {assignees.map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}
        </Select>
        <TextArea label="Description" value={form.description} onChange={(v) => setForm({ ...form, description: v })} />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Deadline" type="date" value={form.deadline ?? ''}
            onChange={(e) => setForm({ ...form, deadline: e.target.value || null })} />
          <Input label="Estimated hours" type="number" min="0" step="0.25" value={form.estimatedHours}
            onChange={(e) => setForm({ ...form, estimatedHours: Number(e.target.value) })} />
        </div>
        <Select label="Status" value={form.status}
          onChange={(e) => setForm({ ...form, status: e.target.value as TaskStatus })}>
          {TASK_STATUSES.map((s) => <option key={s} value={s}>{t(s)}</option>)}
        </Select>
        <ErrorNote error={save.error} />
        <Button type="submit" disabled={save.isPending} className="w-full">Save changes</Button>
      </form>
    </Modal>
  );
}

function LogModal({ task, onClose, onSaved }: { task: Task; onClose: () => void; onSaved: () => void }) {
  const { t } = usePrefs();
  const client = useQueryClient();
  const [workDate, setWorkDate] = useState(today());
  const [hours, setHours] = useState(1);
  const [note, setNote] = useState('');
  const logs = useQuery({ queryKey: ['task-logs', task.id], queryFn: () => timesheetApi.taskLogs(task.id) });
  const save = useMutation({
    mutationFn: () => timesheetApi.logTime(task.id, { workDate, hours, note }),
    onSuccess: () => { onSaved(); client.invalidateQueries({ queryKey: ['task-logs', task.id] }); },
  });
  const remove = useMutation({
    mutationFn: (id: number) => timesheetApi.deleteLog(id),
    onSuccess: () => { onSaved(); client.invalidateQueries({ queryKey: ['task-logs', task.id] }); },
  });
  return (
    <Modal title={`${t('Log hours')} — ${task.title}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate(); }}>
        <div className="grid grid-cols-2 gap-3">
          <Input label="Date" type="date" required max={today()} value={workDate}
            onChange={(e) => setWorkDate(e.target.value)} />
          <Input label="Hours" type="number" required min="0.25" max="24" step="0.25" value={hours}
            onChange={(e) => setHours(Number(e.target.value))} />
        </div>
        <Input label="Note" value={note} onChange={(e) => setNote(e.target.value)} />
        <p className="text-xs text-slate-500">{t('Logging the same day again updates that day.')}</p>
        <ErrorNote error={save.error ?? remove.error} />
        <Button type="submit" disabled={save.isPending} className="w-full">Save changes</Button>
      </form>
      {!!logs.data?.length && (
        <ul className="mt-4 divide-y divide-slate-100">
          {logs.data.map((log) => (
            <li key={log.id} className="flex items-center gap-3 py-2 text-sm">
              <span className="tabular-nums text-slate-600">{log.workDate}</span>
              <span className="font-semibold tabular-nums">{log.hours}h</span>
              <span className="min-w-0 flex-1 truncate text-slate-500">{log.note}</span>
              <Button variant="ghost" onClick={() => remove.mutate(log.id)}>Delete</Button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

// --- Timesheet ---------------------------------------------------------------
export function TimesheetPage({ admin }: { admin: boolean }) {
  const { t } = usePrefs();
  const [mode, setMode] = useState<'week' | 'month'>('week');
  const [date, setDate] = useState(today());
  const [employeeId, setEmployeeId] = useState<number | undefined>(undefined);
  const employees = useQuery({
    queryKey: ['employees', 'timesheet'], queryFn: () => employeesApi.list(''), enabled: admin,
  });
  const { data, isLoading, error } = useQuery({
    queryKey: ['timesheet', mode, date, employeeId],
    queryFn: () => timesheetApi.timesheet({ mode, date, employeeId }),
  });
  const exportCsv = () => {
    if (!data) return;
    download(`timesheet-${data.from}-${data.to}`, [
      ['Date', 'Employee', 'Project', 'Task', 'Hours', 'Note'],
      ...data.entries.map((e) => [e.workDate, e.employeeName, e.projectName, e.taskTitle, e.hours, e.note]),
      [],
      ['Total hours', data.totalHours],
      ...data.byProject.map((p) => ['Project total', p.name, p.hours]),
      ...data.byTask.map((x) => ['Task total', x.name, x.hours]),
    ]);
  };
  const summary = (title: string, rows: { id: number; name: string; hours: number }[]) => (
    <Card>
      <h2 className="mb-2 font-semibold text-slate-900">{t(title)}</h2>
      {rows.length ? (
        <ul className="divide-y divide-slate-100">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0 truncate">{r.name}</span>
              <span className="font-semibold tabular-nums">{r.hours}h</span>
            </li>
          ))}
        </ul>
      ) : <EmptyState message={t('No hours logged.')} />}
    </Card>
  );
  return (
    <>
      <PageHeader title="Timesheet" subtitle={data ? `${data.from} – ${data.to}` : undefined}
        action={<Button variant="ghost" onClick={exportCsv} disabled={!data?.entries.length}>Export CSV</Button>} />
      <Card className="mb-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex gap-2" role="tablist" aria-label="Period">
            {(['week', 'month'] as const).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
                className={`min-h-11 rounded-full px-4 text-sm font-semibold ring-1 ${mode === m ? 'bg-primary text-white ring-primary' : 'bg-white text-slate-600 ring-slate-200'}`}>
                {t(m === 'week' ? 'Week' : 'Month')}
              </button>
            ))}
          </div>
          <Input label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          {admin && (
            <Select label="Employee" value={employeeId ?? ''}
              onChange={(e) => setEmployeeId(e.target.value ? Number(e.target.value) : undefined)}>
              <option value="">{t('All')}</option>
              {(employees.data ?? []).filter((e) => e.role !== 'Display')
                .map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}
            </Select>
          )}
          {data && (
            <p className="ml-auto text-lg font-bold tabular-nums text-slate-900">
              {data.totalHours}h <span className="text-sm font-medium text-slate-500">{t('total')}</span>
            </p>
          )}
        </div>
      </Card>
      <ErrorNote error={error} />
      {isLoading ? <Spinner /> : data && (
        <>
          <div className={`mb-4 grid gap-3 ${admin ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
            {summary('By project', data.byProject)}
            {summary('By task', data.byTask)}
            {admin && summary('By employee', data.byEmployee)}
          </div>
          <Card className="!p-0">
            {data.entries.length ? (
              <ul className="divide-y divide-slate-100">
                {data.entries.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm sm:px-5">
                    <span className="tabular-nums text-slate-500">{e.workDate}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-900">{e.taskTitle}</p>
                      <p className="text-xs text-slate-500">
                        {e.projectName}{admin && ` · ${e.employeeName}`}{e.note && ` · ${e.note}`}
                      </p>
                    </div>
                    <span className="font-semibold tabular-nums">{e.hours}h</span>
                  </li>
                ))}
              </ul>
            ) : <EmptyState message={t('No hours logged in this period.')} />}
          </Card>
        </>
      )}
    </>
  );
}
