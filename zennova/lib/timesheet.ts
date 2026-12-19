import { db } from './db';
import { AppError } from './errors';
import type { TokenUser } from './auth';
import { addDays, isDateOnly, yangonToday } from './time';

export const TASK_STATUSES = ['Pending', 'In Progress', 'Done'] as const;
export const PROJECT_STATUSES = ['Active', 'Completed', 'Archived'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

/** Hours for one day log: >0 and at most 24, two decimals max. */
export function validHours(value: unknown): number {
  const hours = typeof value === 'number' ? value : NaN;
  if (!Number.isFinite(hours) || hours <= 0 || hours > 24)
    throw AppError.badRequest('hours must be greater than 0 and at most 24.');
  return Math.round(hours * 100) / 100;
}

export function validEstimate(value: unknown): number {
  if (value === undefined || value === null) return 0;
  const hours = typeof value === 'number' ? value : NaN;
  if (!Number.isFinite(hours) || hours < 0 || hours > 10000)
    throw AppError.badRequest('estimatedHours must be between 0 and 10000.');
  return Math.round(hours * 100) / 100;
}

export function taskStatus(value: unknown): TaskStatus {
  if (typeof value === 'string' && (TASK_STATUSES as readonly string[]).includes(value))
    return value as TaskStatus;
  throw AppError.badRequest('status must be Pending, In Progress or Done.');
}

export function projectStatus(value: unknown): ProjectStatus {
  if (value === undefined || value === null) return 'Active';
  if (typeof value === 'string' && (PROJECT_STATUSES as readonly string[]).includes(value))
    return value as ProjectStatus;
  throw AppError.badRequest('status must be Active, Completed or Archived.');
}

/** Week (Mon–Sun) or calendar-month range containing `anchor`, inclusive. */
export function periodRange(mode: string | null, anchor: string | null) {
  const day = anchor && isDateOnly(anchor) ? anchor : yangonToday();
  if (mode === 'month') {
    const from = `${day.slice(0, 7)}-01`;
    const next = new Date(`${from}T00:00:00Z`);
    next.setUTCMonth(next.getUTCMonth() + 1);
    return { mode: 'month' as const, from, to: addDays(next.toISOString().slice(0, 10), -1) };
  }
  const dow = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0=Sun
  const from = addDays(day, -((dow + 6) % 7));
  return { mode: 'week' as const, from, to: addDays(from, 6) };
}

export interface TimeEntry {
  id: number;
  taskId: number;
  taskTitle: string;
  projectId: number;
  projectName: string;
  employeeId: number;
  employeeName: string;
  workDate: string;
  hours: number;
  note: string;
}

/** Pure aggregation used by the timesheet endpoint (unit-tested). */
export function summarize(entries: TimeEntry[]) {
  const by = <K extends string | number>(key: (e: TimeEntry) => K, label: (e: TimeEntry) => string) => {
    const map = new Map<K, { id: K; name: string; hours: number }>();
    for (const e of entries) {
      const k = key(e);
      const row = map.get(k) ?? { id: k, name: label(e), hours: 0 };
      row.hours = Math.round((row.hours + e.hours) * 100) / 100;
      map.set(k, row);
    }
    return [...map.values()].sort((a, b) => b.hours - a.hours);
  };
  return {
    totalHours: Math.round(entries.reduce((s, e) => s + e.hours, 0) * 100) / 100,
    byTask: by((e) => e.taskId, (e) => e.taskTitle),
    byProject: by((e) => e.projectId, (e) => e.projectName),
    byEmployee: by((e) => e.employeeId, (e) => e.employeeName),
  };
}

const num = (v: unknown) => Number(v ?? 0);
const dateText = (v: unknown) =>
  v instanceof Date ? v.toISOString().slice(0, 10) : v ? String(v).slice(0, 10) : null;

// --- Projects ---------------------------------------------------------------
function toProject(r: Record<string, unknown>) {
  return {
    id: r.id as number,
    name: r.name as string,
    description: r.description as string,
    status: r.status as ProjectStatus,
    taskCount: num(r.task_count),
    doneCount: num(r.done_count),
    loggedHours: num(r.logged_hours),
  };
}
const PROJECT_SELECT = `SELECT p.*,
  (SELECT count(*) FROM hr_tasks t WHERE t.project_id=p.id) AS task_count,
  (SELECT count(*) FROM hr_tasks t WHERE t.project_id=p.id AND t.status='Done') AS done_count,
  (SELECT coalesce(sum(l.hours),0) FROM hr_time_logs l JOIN hr_tasks t ON t.id=l.task_id WHERE t.project_id=p.id) AS logged_hours
  FROM hr_projects p`;

export async function listProjects(user: TokenUser) {
  const rows =
    user.role === 'Admin'
      ? await db().query(`${PROJECT_SELECT} ORDER BY p.status, p.name`)
      : await db().query(
          `${PROJECT_SELECT} WHERE EXISTS (SELECT 1 FROM hr_tasks t WHERE t.project_id=p.id AND t.assignee=$1) ORDER BY p.name`,
          [user.id],
        );
  return rows.map(toProject);
}

export async function createProject(
  user: TokenUser,
  input: { name: string; description: string; status: unknown },
) {
  const rows = await db()`INSERT INTO hr_projects (name, description, status, created_by)
    VALUES (${input.name.trim()}, ${input.description.trim()}, ${projectStatus(input.status)}, ${user.id})
    RETURNING id`;
  const [row] = await db().query(`${PROJECT_SELECT} WHERE p.id=$1`, [rows[0].id]);
  return toProject(row);
}

export async function updateProject(
  id: number,
  input: { name: string; description: string; status: unknown },
) {
  const rows = await db()`UPDATE hr_projects SET name=${input.name.trim()},
    description=${input.description.trim()}, status=${projectStatus(input.status)}, updated_at=now()
    WHERE id=${id} RETURNING id`;
  if (!rows[0]) throw AppError.notFound('Project');
  const [row] = await db().query(`${PROJECT_SELECT} WHERE p.id=$1`, [id]);
  return toProject(row);
}

// --- Tasks ------------------------------------------------------------------
function toTask(r: Record<string, unknown>) {
  return {
    id: r.id as number,
    projectId: r.project_id as number,
    projectName: r.project_name as string,
    title: r.title as string,
    description: r.description as string,
    assigneeId: r.assignee as number,
    assigneeName: r.assignee_name as string,
    status: r.status as TaskStatus,
    deadline: dateText(r.deadline),
    estimatedHours: num(r.estimated_hours),
    loggedHours: num(r.logged_hours),
  };
}
const TASK_SELECT = `SELECT t.*, p.name AS project_name, e."FullName" AS assignee_name,
  (SELECT coalesce(sum(l.hours),0) FROM hr_time_logs l WHERE l.task_id=t.id) AS logged_hours
  FROM hr_tasks t JOIN hr_projects p ON p.id=t.project_id
  JOIN "Employees" e ON e."Id"=t.assignee`;

async function findTask(id: number) {
  const [row] = await db().query(`${TASK_SELECT} WHERE t.id=$1`, [id]);
  if (!row) throw AppError.notFound('Task');
  return row;
}

export async function listTasks(
  user: TokenUser,
  filters: { status?: string | null; projectId?: string | null; employeeId?: string | null },
) {
  const status =
    filters.status && (TASK_STATUSES as readonly string[]).includes(filters.status)
      ? filters.status
      : null;
  const projectId = filters.projectId ? Number(filters.projectId) || null : null;
  // Employee always sees own tasks only, whatever employeeId they pass.
  const employeeId =
    user.role === 'Admin' ? (filters.employeeId ? Number(filters.employeeId) || null : null) : user.id;
  const rows = await db().query(
    `${TASK_SELECT}
     WHERE ($1::text IS NULL OR t.status=$1)
       AND ($2::int IS NULL OR t.project_id=$2)
       AND ($3::int IS NULL OR t.assignee=$3)
     ORDER BY CASE t.status WHEN 'In Progress' THEN 0 WHEN 'Pending' THEN 1 ELSE 2 END,
       t.deadline NULLS LAST, t.id DESC`,
    [status, projectId, employeeId],
  );
  return rows.map(toTask);
}

export interface TaskInput {
  projectId: number;
  title: string;
  description: string;
  assigneeId: number;
  status: unknown;
  deadline: string | null;
  estimatedHours: unknown;
}

async function checkTaskRefs(input: TaskInput) {
  const [project] = await db()`SELECT 1 FROM hr_projects WHERE id=${input.projectId}`;
  if (!project) throw AppError.badRequest('Selected project does not exist.');
  const [employee] =
    await db()`SELECT 1 FROM "Employees" WHERE "Id"=${input.assigneeId} AND "IsActive" AND "Role"<>2`;
  if (!employee) throw AppError.badRequest('Selected employee does not exist or is not active.');
  if (input.deadline !== null && !isDateOnly(input.deadline))
    throw AppError.badRequest('deadline must be yyyy-MM-dd.');
}

export async function createTask(user: TokenUser, input: TaskInput) {
  await checkTaskRefs(input);
  const status = taskStatus(input.status ?? 'Pending');
  const rows = await db()`INSERT INTO hr_tasks
      (project_id, title, description, assignee, created_by, status, deadline, estimated_hours, completed_at)
    VALUES (${input.projectId}, ${input.title.trim()}, ${input.description.trim()}, ${input.assigneeId},
      ${user.id}, ${status}, ${input.deadline}, ${validEstimate(input.estimatedHours)},
      ${status === 'Done' ? new Date().toISOString() : null})
    RETURNING id`;
  return toTask(await findTask(rows[0].id as number));
}

/** Admin edits everything; employee may only change status of own task. */
export async function updateTask(user: TokenUser, id: number, body: Record<string, unknown>) {
  const existing = await findTask(id);
  if (user.role !== 'Admin') {
    if (existing.assignee !== user.id) throw AppError.forbidden();
    const status = taskStatus(body.status);
    await db()`UPDATE hr_tasks SET status=${status},
      completed_at=${status === 'Done' ? new Date().toISOString() : null}, updated_at=now()
      WHERE id=${id}`;
    return toTask(await findTask(id));
  }
  const input: TaskInput = {
    projectId: typeof body.projectId === 'number' ? body.projectId : (existing.project_id as number),
    title: typeof body.title === 'string' && body.title.trim() ? body.title : (existing.title as string),
    description: typeof body.description === 'string' ? body.description : (existing.description as string),
    assigneeId: typeof body.assigneeId === 'number' ? body.assigneeId : (existing.assignee as number),
    status: body.status ?? existing.status,
    deadline:
      body.deadline === undefined ? dateText(existing.deadline) : (body.deadline as string | null),
    estimatedHours: body.estimatedHours ?? num(existing.estimated_hours),
  };
  await checkTaskRefs(input);
  const status = taskStatus(input.status);
  await db()`UPDATE hr_tasks SET project_id=${input.projectId}, title=${input.title.trim()},
    description=${input.description.trim()}, assignee=${input.assigneeId}, status=${status},
    deadline=${input.deadline}, estimated_hours=${validEstimate(input.estimatedHours)},
    completed_at=${status === 'Done' ? (existing.completed_at ?? new Date().toISOString()) : null},
    updated_at=now() WHERE id=${id}`;
  return toTask(await findTask(id));
}

export async function deleteTask(id: number) {
  const rows = await db()`DELETE FROM hr_tasks WHERE id=${id} RETURNING id`;
  if (!rows[0]) throw AppError.notFound('Task');
}

// --- Time logs ---------------------------------------------------------------
function toEntry(r: Record<string, unknown>): TimeEntry {
  return {
    id: r.id as number,
    taskId: r.task_id as number,
    taskTitle: r.task_title as string,
    projectId: r.project_id as number,
    projectName: r.project_name as string,
    employeeId: r.employee as number,
    employeeName: r.employee_name as string,
    workDate: dateText(r.work_date) as string,
    hours: num(r.hours),
    note: r.note as string,
  };
}
const LOG_SELECT = `SELECT l.*, t.title AS task_title, t.project_id, p.name AS project_name,
  e."FullName" AS employee_name
  FROM hr_time_logs l JOIN hr_tasks t ON t.id=l.task_id
  JOIN hr_projects p ON p.id=t.project_id JOIN "Employees" e ON e."Id"=l.employee`;

export async function listTaskLogs(user: TokenUser, taskId: number) {
  const task = await findTask(taskId);
  if (user.role !== 'Admin' && task.assignee !== user.id) throw AppError.forbidden();
  const rows = await db().query(`${LOG_SELECT} WHERE l.task_id=$1 ORDER BY l.work_date DESC`, [taskId]);
  return rows.map(toEntry);
}

/** Assignee logs own hours (admin may log on behalf); one row per task/day. */
export async function logTime(
  user: TokenUser,
  taskId: number,
  input: { workDate: string; hours: unknown; note: string },
) {
  const task = await findTask(taskId);
  if (user.role !== 'Admin' && task.assignee !== user.id) throw AppError.forbidden();
  if (!isDateOnly(input.workDate)) throw AppError.badRequest('workDate must be yyyy-MM-dd.');
  if (input.workDate > yangonToday()) throw AppError.badRequest('workDate cannot be in the future.');
  const rows = await db()`INSERT INTO hr_time_logs (task_id, employee, work_date, hours, note)
    VALUES (${taskId}, ${task.assignee as number}, ${input.workDate}, ${validHours(input.hours)}, ${input.note.trim()})
    ON CONFLICT (task_id, employee, work_date)
    DO UPDATE SET hours=EXCLUDED.hours, note=EXCLUDED.note, updated_at=now()
    RETURNING id`;
  const [row] = await db().query(`${LOG_SELECT} WHERE l.id=$1`, [rows[0].id]);
  return toEntry(row);
}

export async function deleteTimeLog(user: TokenUser, id: number) {
  const [log] = await db()`SELECT employee FROM hr_time_logs WHERE id=${id}`;
  if (!log) throw AppError.notFound('Time log');
  if (user.role !== 'Admin' && log.employee !== user.id) throw AppError.forbidden();
  await db()`DELETE FROM hr_time_logs WHERE id=${id}`;
}

// --- Timesheet ---------------------------------------------------------------
export async function getTimesheet(
  user: TokenUser,
  query: { mode: string | null; date: string | null; employeeId: string | null },
) {
  const period = periodRange(query.mode, query.date);
  const employeeId =
    user.role === 'Admin' ? (query.employeeId ? Number(query.employeeId) || null : null) : user.id;
  const rows = await db().query(
    `${LOG_SELECT} WHERE l.work_date BETWEEN $1 AND $2
       AND ($3::int IS NULL OR l.employee=$3)
     ORDER BY l.work_date, e."FullName", p.name, t.title`,
    [period.from, period.to, employeeId],
  );
  const entries = rows.map(toEntry);
  return { ...period, entries, ...summarize(entries) };
}
