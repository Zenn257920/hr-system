'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Avatar, Button, Card, EmptyState, Input, Modal, PageHeader, Select, Spinner,
} from '../../components/ui';
import { usePrefs } from '../../components/Preferences';
import { useAuth } from '../auth/AuthContext';
import { apiErrorMessage } from '../../lib/apiClient';
import { download } from '../../lib/export';
import { employeesApi } from '../employees/api';
import { timesheetApi, type ProjectForm, type TaskForm } from './api';
import type { Project, Task, TaskPriority, TaskStatus } from '../../types';

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Yangon' });
const TASK_STATUSES: TaskStatus[] = ['To Do', 'In Progress', 'In Review', 'Done', 'Re-Develop', 'Cancel'];
const PRIORITIES: TaskPriority[] = ['Low', 'Medium', 'High'];
const pill: Record<string, string> = {
  'To Do': 'bg-slate-100 text-slate-700 ring-slate-200',
  'In Progress': 'bg-blue-50 text-blue-700 ring-blue-200',
  'In Review': 'bg-violet-50 text-violet-700 ring-violet-200',
  Done: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  'Re-Develop': 'bg-amber-50 text-amber-700 ring-amber-200',
  Cancel: 'bg-red-50 text-red-700 ring-red-200',
  Active: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  Completed: 'bg-blue-50 text-blue-700 ring-blue-200',
  Archived: 'bg-slate-100 text-slate-600 ring-slate-200',
  Low: 'bg-slate-100 text-slate-600 ring-slate-200',
  Medium: 'bg-amber-50 text-amber-700 ring-amber-200',
  High: 'bg-red-50 text-red-700 ring-red-200',
};
const columnBar: Record<TaskStatus, string> = {
  'To Do': 'bg-slate-400', 'In Progress': 'bg-blue-500', 'In Review': 'bg-violet-500',
  Done: 'bg-emerald-500', 'Re-Develop': 'bg-amber-500', Cancel: 'bg-red-400',
};
function Pill({ value }: { value: string }) {
  const { t } = usePrefs();
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${pill[value] ?? pill['To Do']}`}>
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

/** Mirror of the server rule (lib/timesheet canTransition) for buttons. */
function allowedMoves(userId: number, admin: boolean, task: Task): TaskStatus[] {
  if (admin) return TASK_STATUSES.filter((s) => s !== task.status);
  const moves: TaskStatus[] = [];
  if (task.assigneeId === userId && (task.status === 'To Do' || task.status === 'Re-Develop'))
    moves.push('In Progress');
  if (task.reporterId === userId) {
    if (task.status === 'In Progress') moves.push('In Review');
    if (task.status === 'In Review') moves.push('Done', 'Re-Develop');
    if (task.status === 'To Do') moves.push('In Progress');
    if (task.status !== 'Done' && task.status !== 'Cancel') moves.push('Cancel');
  }
  return [...new Set(moves)];
}

// --- Projects (HR Admin) -----------------------------------------------------
export function ProjectsPage() {
  const { t } = usePrefs();
  const client = useQueryClient();
  const [editing, setEditing] = useState<Project | 'new' | null>(null);
  const { data, isLoading, error } = useQuery({ queryKey: ['projects'], queryFn: timesheetApi.projects });
  return (
    <>
      <PageHeader title="Projects"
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
              <p className="text-xs font-semibold text-slate-400">{p.code}</p>
              {p.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{p.description}</p>}
              <p className="mt-3 text-sm tabular-nums text-slate-600">
                {p.doneCount}/{p.taskCount} {t('tasks done')} · {p.loggedHours}h {t('logged')}
              </p>
              <p className="mt-1 text-sm text-slate-600">
                {t('Team leaders')}: {p.leaderNames.length ? p.leaderNames.join(', ') : '—'}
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
  const employees = useQuery({ queryKey: ['employees', 'leaders'], queryFn: () => employeesApi.list('') });
  const [form, setForm] = useState<ProjectForm>({
    name: project?.name ?? '', code: project?.code ?? '', description: project?.description ?? '',
    status: project?.status ?? 'Active', leaderIds: project?.leaderIds ?? [],
  });
  const save = useMutation({
    mutationFn: () => (project ? timesheetApi.updateProject(project.id, form) : timesheetApi.createProject(form)),
    onSuccess: onSaved,
  });
  const candidates = (employees.data ?? []).filter((e) => e.isActive && e.role === 'Employee');
  const toggleLeader = (id: number) =>
    setForm((f) => ({ ...f, leaderIds: f.leaderIds.includes(id) ? f.leaderIds.filter((x) => x !== id) : [...f.leaderIds, id] }));
  return (
    <Modal title={t(project ? 'Edit project' : 'New project')} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate(); }}>
        <Input label="Project name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Input label="Project code" value={form.code}
          onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
        <TextArea label="Description" value={form.description} onChange={(v) => setForm({ ...form, description: v })} />
        <Select label="Status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
          {['Active', 'Completed', 'Archived'].map((s) => <option key={s} value={s}>{t(s)}</option>)}
        </Select>
        <fieldset>
          <legend className="text-sm font-medium text-slate-700">{t('Team leaders with project access')}</legend>
          <div className="mt-1 max-h-44 space-y-1 overflow-y-auto rounded-[9px] ring-1 ring-slate-200 p-2">
            {candidates.map((e) => (
              <label key={e.id} className="flex min-h-11 items-center gap-3 rounded-lg px-2 text-sm hover:bg-slate-50">
                <input type="checkbox" className="h-5 w-5 accent-[#2563eb]"
                  checked={form.leaderIds.includes(e.id)} onChange={() => toggleLeader(e.id)} />
                <span className="min-w-0 flex-1 truncate">{e.fullName}</span>
                {e.isTeamLeader && <Pill value="Team Leader" />}
              </label>
            ))}
            {!candidates.length && <p className="px-2 py-3 text-sm text-slate-500">{t('No employees yet.')}</p>}
          </div>
        </fieldset>
        <ErrorNote error={save.error} />
        <Button type="submit" disabled={save.isPending} className="w-full">Save changes</Button>
      </form>
    </Modal>
  );
}

// --- Unified Tasks & Timesheet ----------------------------------------------
export function TasksPage({ admin, initialTab = 'board' }: { admin: boolean; initialTab?: 'board' | 'timesheet' }) {
  const { t } = usePrefs();
  const { user } = useAuth();
  const client = useQueryClient();
  const [tab, setTab] = useState<'board' | 'timesheet'>(initialTab);
  const [search, setSearch] = useState('');
  const [projectId, setProjectId] = useState<number | undefined>(undefined);
  const [editing, setEditing] = useState<Task | 'new' | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  // Mobile board: one status at a time (tabs), instead of side-scrolling columns.
  const [mobileStatus, setMobileStatus] = useState<TaskStatus>('To Do');
  const mobilePicked = useRef(false);
  const touchX = useRef<number | null>(null);
  const projects = useQuery({ queryKey: ['projects'], queryFn: timesheetApi.projects });
  const { data, isLoading, error } = useQuery({
    queryKey: ['tasks', projectId],
    queryFn: () => timesheetApi.tasks({ projectId }),
  });
  const canCreate = admin || (projects.data ?? []).some((p) => p.canCreate);
  const visible = (data ?? []).filter((task) =>
    `${task.title} ${task.taskKey} ${task.projectName} ${task.assigneeName}`
      .toLowerCase().includes(search.trim().toLowerCase()));
  const detail = visible.find((task) => task.id === detailId) ?? data?.find((task) => task.id === detailId) ?? null;
  // First load on mobile: open on a status that actually has tasks.
  useEffect(() => {
    if (mobilePicked.current || !data?.length) return;
    mobilePicked.current = true;
    const first = (['In Progress', 'To Do', 'In Review', 'Re-Develop', 'Done', 'Cancel'] as TaskStatus[])
      .find((s) => data.some((task) => task.status === s));
    if (first) setMobileStatus(first);
  }, [data]);
  const swipeStatus = (dir: 1 | -1) => {
    const i = TASK_STATUSES.indexOf(mobileStatus) + dir;
    if (i >= 0 && i < TASK_STATUSES.length) {
      mobilePicked.current = true;
      setMobileStatus(TASK_STATUSES[i]);
    }
  };
  return (
    <>
      <PageHeader title="Tasks & Timesheet"
        action={canCreate ? <Button onClick={() => setEditing('new')}>Assign task</Button> : undefined} />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="flex gap-2" role="tablist" aria-label="View">
          {(['board', 'timesheet'] as const).map((v) => (
            <button key={v} type="button" role="tab" aria-selected={tab === v} onClick={() => setTab(v)}
              className={`min-h-11 rounded-full px-4 text-sm font-semibold ring-1 ${tab === v ? 'bg-primary text-white ring-primary' : 'bg-white text-slate-600 ring-slate-200'}`}>
              {t(v === 'board' ? 'Board' : 'Timesheet')}
            </button>
          ))}
        </div>
        {tab === 'board' && (
          <>
            <div className="w-full sm:min-w-48 sm:max-w-xs sm:flex-1">
              <Input label="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <div className="w-full sm:w-auto">
              <Select label="Project" value={projectId ?? ''}
                onChange={(e) => setProjectId(e.target.value ? Number(e.target.value) : undefined)}>
                <option value="">{t('All')}</option>
                {(projects.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </div>
          </>
        )}
      </div>
      {tab === 'timesheet' ? (
        <TimesheetSection admin={admin || !!user?.isTeamLeader} />
      ) : (
        <>
          <ErrorNote error={error} />
          {isLoading ? <Spinner /> : (
            <>
              {/* Mobile (<768px): status tabs + one full-width column, swipe to switch */}
              <div className="md:hidden"
                onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
                onTouchEnd={(e) => {
                  if (touchX.current === null) return;
                  const dx = e.changedTouches[0].clientX - touchX.current;
                  touchX.current = null;
                  if (Math.abs(dx) > 60) swipeStatus(dx < 0 ? 1 : -1);
                }}>
                <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label={t('Status')}>
                  {TASK_STATUSES.map((status) => {
                    const count = visible.filter((task) => task.status === status).length;
                    const selected = mobileStatus === status;
                    return (
                      <button key={status} type="button" role="tab" aria-selected={selected}
                        onClick={() => { mobilePicked.current = true; setMobileStatus(status); }}
                        className={`flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold ring-1 ${selected ? 'bg-primary text-white ring-primary' : 'bg-white text-slate-600 ring-slate-200'}`}>
                        <span className={`h-2 w-2 rounded-full ${columnBar[status]}`} />
                        {t(status)}
                        <span className={`rounded-full px-1.5 text-xs font-bold tabular-nums ${selected ? 'bg-white/25 text-white' : 'bg-slate-100 text-slate-500'}`}>
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className={`mb-3 mt-2 h-1.5 rounded-full ${columnBar[mobileStatus]}`} />
                <section aria-label={t(mobileStatus)} className="space-y-3">
                  {visible.filter((task) => task.status === mobileStatus).map((task) => (
                    <TaskCard key={task.id} task={task} onOpen={() => setDetailId(task.id)} />
                  ))}
                  {!visible.some((task) => task.status === mobileStatus) && (
                    <p className="rounded-[14px] border border-dashed border-slate-200 px-3 py-6 text-center text-sm text-slate-400">
                      {t('No tasks here.')}
                    </p>
                  )}
                </section>
              </div>
              {/* Desktop: kanban columns */}
              <div className="-mx-6 hidden overflow-x-auto px-6 pb-2 md:block">
                <div className="flex min-w-max items-start gap-3">
                  {TASK_STATUSES.map((status) => {
                    const column = visible.filter((task) => task.status === status);
                    return (
                      <section key={status} aria-label={t(status)} className="w-72 shrink-0">
                        <header className="mb-2 flex items-center justify-between px-1">
                          <h2 className="text-sm font-bold text-slate-800">{t(status)}</h2>
                          <span className="text-sm font-semibold tabular-nums text-slate-500">{column.length}</span>
                        </header>
                        <div className={`mb-3 h-1.5 rounded-full ${columnBar[status]}`} />
                        <div className="space-y-3">
                          {column.map((task) => (
                            <TaskCard key={task.id} task={task} onOpen={() => setDetailId(task.id)} />
                          ))}
                          {!column.length && (
                            <p className="rounded-[14px] border border-dashed border-slate-200 px-3 py-6 text-center text-sm text-slate-400">
                              {t('No tasks here.')}
                            </p>
                          )}
                        </div>
                      </section>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </>
      )}
      {editing && (
        <TaskModal task={editing === 'new' ? null : editing} onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); client.invalidateQueries(); }} />
      )}
      {detail && (
        <TaskDetail task={detail} admin={admin} onClose={() => setDetailId(null)}
          onEdit={() => { setEditing(detail); setDetailId(null); }} />
      )}
    </>
  );
}

function TaskCard({ task, onOpen }: { task: Task; onOpen: () => void }) {
  const { t } = usePrefs();
  const overdue = task.deadline && task.deadline < today() && task.status !== 'Done' && task.status !== 'Cancel';
  const progress = task.estimatedHours > 0 ? Math.min(100, (task.loggedHours / task.estimatedHours) * 100) : 0;
  return (
    <button type="button" onClick={onOpen}
      className="block w-full rounded-[14px] bg-white p-4 text-left ring-1 ring-slate-200 transition hover:ring-primary">
      <p className="font-semibold leading-snug text-slate-900">{task.title}</p>
      <p className="mt-1 text-xs font-medium text-emerald-700">{task.projectName}</p>
      <p className="mt-1 text-xs font-semibold text-primary">{task.taskKey}</p>
      {task.deadline && (
        <p className={`mt-1 text-xs tabular-nums ${overdue ? 'font-bold text-red-600' : 'text-slate-500'}`}>
          {t('Deadline')} {task.deadline}
        </p>
      )}
      {task.isFrozen && (
        <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-700">
          {t('Status')}: {t('Freeze')}
        </p>
      )}
      <div className="mt-3 flex items-center justify-between gap-2">
        <Pill value={task.priority} />
        <span className="flex min-w-0 items-center gap-2 text-xs text-slate-600">
          <Avatar name={task.assigneeName} />
          <span className="max-w-28 truncate">{task.assigneeName}</span>
        </span>
      </div>
      <p className="mt-3 text-xs tabular-nums text-slate-500">
        {`${task.loggedHours}h / ${task.estimatedHours}h`} {t('logged')}
      </p>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
      </div>
    </button>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  const { t } = usePrefs();
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">{t(label)}</dt>
      <dd className="mt-0.5 break-words text-sm font-medium text-slate-800">{value || '—'}</dd>
    </div>
  );
}

function TaskDetail({ task, admin, onClose, onEdit }: {
  task: Task; admin: boolean; onClose: () => void; onEdit: () => void;
}) {
  const { t } = usePrefs();
  const { user } = useAuth();
  const client = useQueryClient();
  const invalidate = () => client.invalidateQueries();
  const move = useMutation({
    mutationFn: (status: TaskStatus) => timesheetApi.updateTask(task.id, { status }),
    onSuccess: invalidate,
  });
  const accept = useMutation({
    mutationFn: (a: 'Accepted' | 'Rejected') => timesheetApi.acceptTask(task.id, a),
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: () => timesheetApi.deleteTask(task.id),
    onSuccess: () => { invalidate(); onClose(); },
  });
  if (!user) return null;
  const moves = allowedMoves(user.id, admin, task);
  const canEdit = admin || task.reporterId === user.id;
  const isAssignee = task.assigneeId === user.id;
  const currentIndex = TASK_STATUSES.indexOf(task.status);
  return (
    <Modal title={task.title} onClose={onClose}>
      <div className="space-y-5">
        <ol className="flex overflow-x-auto" aria-label={t('Status')}>
          {TASK_STATUSES.map((s, i) => (
            <li key={s} aria-current={s === task.status ? 'step' : undefined}
              className={`min-w-24 flex-1 px-2 py-2 text-center text-[11px] font-bold uppercase tracking-wide [clip-path:polygon(0_0,calc(100%-10px)_0,100%_50%,calc(100%-10px)_100%,0_100%,10px_50%)] ${i === currentIndex ? 'bg-primary text-white' : i < currentIndex ? 'bg-blue-100 text-primary' : 'bg-slate-100 text-slate-500'}`}>
              {t(s)}
            </li>
          ))}
        </ol>
        {task.description && <p className="whitespace-pre-wrap text-sm text-slate-600">{task.description}</p>}
        <div className="grid gap-5 sm:grid-cols-2">
          <section>
            <h3 className="mb-3 border-b border-slate-100 pb-2 font-semibold text-slate-900">{t('Task Info')}</h3>
            <dl className="grid grid-cols-2 gap-3">
              <Field label="Project" value={task.projectName} />
              <Field label="Task key" value={task.taskKey} />
              <Field label="Task Priority" value={t(task.priority)} />
              <Field label="Task Type" value={task.taskType} />
              <Field label="Reporter" value={task.reporterName ?? ''} />
              <Field label="Assigned Person" value={task.assigneeName} />
              <Field label="Department" value={task.departmentName ?? ''} />
              <Field label="Report to" value={task.reportToName ?? ''} />
              <Field label="Task Acceptance" value={t(task.acceptance)} />
              <Field label="Freeze" value={task.isFrozen ? t('Yes') : t('No')} />
            </dl>
          </section>
          <section>
            <h3 className="mb-3 border-b border-slate-100 pb-2 font-semibold text-slate-900">{t('Planning')}</h3>
            <dl className="grid grid-cols-2 gap-3">
              <Field label="Assign Date/Time" value={task.assignedAt ? task.assignedAt.slice(0, 16).replace('T', ' ') : ''} />
              <Field label="Deadline" value={task.deadline ?? ''} />
              <Field label="Measurement Type" value={t('Hour Base')} />
              <Field label="Estimated Hour" value={`${task.estimatedHours}h`} />
              <Field label="Logged hours" value={`${task.loggedHours}h`} />
            </dl>
          </section>
        </div>
        <ErrorNote error={move.error ?? accept.error ?? remove.error} />
        <div className="flex flex-wrap gap-2">
          {isAssignee && task.acceptance === 'Pending' && (
            <>
              <Button onClick={() => accept.mutate('Accepted')} disabled={accept.isPending}>Accept task</Button>
              <Button variant="ghost" onClick={() => accept.mutate('Rejected')} disabled={accept.isPending}>Reject task</Button>
            </>
          )}
          {moves.map((s) => (
            <Button key={s} variant={s === 'Cancel' ? 'danger' : 'primary'}
              onClick={() => move.mutate(s)} disabled={move.isPending}>
              {`${t('Move to')} ${t(s)}`}
            </Button>
          ))}
          {canEdit && <Button variant="ghost" onClick={onEdit}>Edit</Button>}
          {canEdit && (
            <Button variant="danger" disabled={remove.isPending}
              onClick={() => confirm(t('Delete this task?')) && remove.mutate()}>Delete</Button>
          )}
        </div>
        <TaskLogs task={task} canLog={admin || isAssignee} />
      </div>
    </Modal>
  );
}

function TaskLogs({ task, canLog }: { task: Task; canLog: boolean }) {
  const { t } = usePrefs();
  const client = useQueryClient();
  const [workDate, setWorkDate] = useState(today());
  const [hours, setHours] = useState(1);
  const [note, setNote] = useState('');
  const logs = useQuery({ queryKey: ['task-logs', task.id], queryFn: () => timesheetApi.taskLogs(task.id) });
  // Saving a day that already has a log overwrites it, so prefill that log
  // once per selected date instead of the 1h/blank defaults.
  const prefilledFor = useRef<string | null>(null);
  useEffect(() => {
    if (!logs.data || prefilledFor.current === workDate) return;
    const existing = logs.data.find((l) => l.workDate === workDate && l.employeeId === task.assigneeId);
    if (existing) { setHours(existing.hours); setNote(existing.note); }
    prefilledFor.current = workDate;
  }, [logs.data, workDate, task.assigneeId]);
  const refresh = () => {
    client.invalidateQueries({ queryKey: ['task-logs', task.id] });
    client.invalidateQueries({ queryKey: ['tasks'] });
    client.invalidateQueries({ queryKey: ['timesheet'] });
  };
  const save = useMutation({
    mutationFn: () => timesheetApi.logTime(task.id, { workDate, hours, note }),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: number) => timesheetApi.deleteLog(id),
    onSuccess: refresh,
  });
  const total = (logs.data ?? []).reduce((sum, l) => sum + l.hours, 0);
  return (
    <section>
      <h3 className="mb-3 border-b border-slate-100 pb-2 font-semibold text-slate-900">
        {t('Timesheet')} · {total}h {t('total')}
      </h3>
      {canLog && (
        <form className="space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate(); }}>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Date" type="date" required max={today()} value={workDate}
              onChange={(e) => setWorkDate(e.target.value)} />
            <Input label="Hours" type="number" required min="0.25" max="24" step="0.25" value={hours}
              onChange={(e) => setHours(Number(e.target.value))} />
          </div>
          <Input label="Note" value={note} onChange={(e) => setNote(e.target.value)} />
          <ErrorNote error={save.error ?? remove.error} />
          <Button type="submit" disabled={save.isPending}>Log hours</Button>
        </form>
      )}
      {!!logs.data?.length && (
        <ul className="mt-4 divide-y divide-slate-100">
          {logs.data.map((log) => (
            <li key={log.id} className="flex items-center gap-3 py-2 text-sm">
              <span className="tabular-nums text-slate-600">{log.workDate}</span>
              <span className="font-semibold tabular-nums">{log.hours}h</span>
              <span className="min-w-0 flex-1 truncate text-slate-500">{log.note}</span>
              {canLog && <Button variant="ghost" onClick={() => remove.mutate(log.id)}>Delete</Button>}
            </li>
          ))}
        </ul>
      )}
      {logs.data && !logs.data.length && <EmptyState message={t('No hours logged.')} />}
    </section>
  );
}

function TaskModal({ task, onClose, onSaved }: { task: Task | null; onClose: () => void; onSaved: () => void }) {
  const { t } = usePrefs();
  const { user } = useAuth();
  const projects = useQuery({ queryKey: ['projects'], queryFn: timesheetApi.projects });
  const employees = useQuery({ queryKey: ['assignable-employees'], queryFn: timesheetApi.assignableEmployees });
  const [form, setForm] = useState<TaskForm>({
    projectId: task?.projectId ?? 0, title: task?.title ?? '', description: task?.description ?? '',
    assigneeId: task?.assigneeId ?? 0, status: task?.status ?? 'To Do',
    priority: task?.priority ?? 'Medium', taskType: task?.taskType ?? 'Project Task',
    reportToId: task?.reportToId ?? user?.id ?? null, isFrozen: task?.isFrozen ?? false,
    deadline: task?.deadline ?? null, estimatedHours: task?.estimatedHours ?? 0,
  });
  const save = useMutation({
    mutationFn: () => (task ? timesheetApi.updateTask(task.id, form) : timesheetApi.createTask(form)),
    onSuccess: onSaved,
  });
  const usableProjects = (projects.data ?? []).filter(
    (p) => (p.canCreate || p.id === form.projectId) && (p.status !== 'Archived' || p.id === form.projectId));
  return (
    <Modal title={t(task ? 'Edit task' : 'Assign task')} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e: FormEvent) => { e.preventDefault(); save.mutate(); }}>
        <Input label="Task name" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <Select label="Project" required value={form.projectId || ''}
          onChange={(e) => setForm({ ...form, projectId: Number(e.target.value) })}>
          <option value="" disabled>{t('Select project')}</option>
          {usableProjects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
        <Select label="Employee" required value={form.assigneeId || ''}
          onChange={(e) => setForm({ ...form, assigneeId: Number(e.target.value) })}>
          <option value="" disabled>{t('Select employee')}</option>
          {(employees.data ?? []).map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}
        </Select>
        <TextArea label="Description" value={form.description} onChange={(v) => setForm({ ...form, description: v })} />
        <div className="grid grid-cols-2 gap-3">
          <Select label="Task Priority" value={form.priority}
            onChange={(e) => setForm({ ...form, priority: e.target.value as TaskPriority })}>
            {PRIORITIES.map((p) => <option key={p} value={p}>{t(p)}</option>)}
          </Select>
          <Input label="Task Type" value={form.taskType}
            onChange={(e) => setForm({ ...form, taskType: e.target.value })} />
          <Input label="Deadline" type="date" value={form.deadline ?? ''}
            onChange={(e) => setForm({ ...form, deadline: e.target.value || null })} />
          <Input label="Estimated hours" type="number" min="0" step="0.25" value={form.estimatedHours}
            onChange={(e) => setForm({ ...form, estimatedHours: Number(e.target.value) })} />
        </div>
        <Select label="Report to" value={form.reportToId ?? ''}
          onChange={(e) => setForm({ ...form, reportToId: e.target.value ? Number(e.target.value) : null })}>
          <option value="">{t('Select employee')}</option>
          {(employees.data ?? []).map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}
        </Select>
        <Select label="Status" value={form.status}
          onChange={(e) => setForm({ ...form, status: e.target.value as TaskStatus })}>
          {TASK_STATUSES.map((s) => <option key={s} value={s}>{t(s)}</option>)}
        </Select>
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-slate-700">
          <input type="checkbox" className="h-5 w-5 accent-[#2563eb]" checked={form.isFrozen}
            onChange={(e) => setForm({ ...form, isFrozen: e.target.checked })} />
          {t('Freeze')}
        </label>
        <ErrorNote error={save.error} />
        <Button type="submit" disabled={save.isPending} className="w-full">Save changes</Button>
      </form>
    </Modal>
  );
}

// --- Timesheet tab ------------------------------------------------------------
function TimesheetSection({ admin }: { admin: boolean }) {
  const { t } = usePrefs();
  const [mode, setMode] = useState<'week' | 'month'>('week');
  const [date, setDate] = useState(today());
  const [employeeId, setEmployeeId] = useState<number | undefined>(undefined);
  const employees = useQuery({
    queryKey: ['assignable-employees'], queryFn: timesheetApi.assignableEmployees, enabled: admin,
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
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500">{data ? `${data.from} – ${data.to}` : ''}</p>
        <Button variant="ghost" onClick={exportCsv} disabled={!data?.entries.length}>Export CSV</Button>
      </div>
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
              {(employees.data ?? []).map((e) => <option key={e.id} value={e.id}>{e.fullName}</option>)}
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

/** Old /admin/timesheet and /my-timesheet routes land on the unified page. */
export function TimesheetPage({ admin }: { admin: boolean }) {
  return <TasksPage admin={admin} initialTab="timesheet" />;
}
