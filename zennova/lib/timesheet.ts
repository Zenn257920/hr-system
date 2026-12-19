import { db } from './db';
import { AppError } from './errors';
import type { TokenUser } from './auth';
import { addDays, isDateOnly, yangonToday } from './time';

export const TASK_STATUSES = [
  'To Do',
  'In Progress',
  'In Review',
  'Done',
  'Re-Develop',
  'Cancel',
] as const;
export const PROJECT_STATUSES = ['Active', 'Completed', 'Archived'] as const;
export const TASK_PRIORITIES = ['Low', 'Medium', 'High'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

/**
 * Who may move a task between kanban columns (server-enforced):
 * - Admin: everything.
 * - Assignee (employee): accept and work — To Do/Re-Develop -> In Progress.
 * - Assigner (the Team Leader/Admin who assigned it, created_by):
 *   In Progress -> In Review -> Done / Re-Develop, and Cancel.
 * Review/Done are never the assignee's call.
 */
export function canTransition(
  actor: { id: number; role: string },
  task: { assignee: number; createdBy: number | null },
  from: TaskStatus,
  to: TaskStatus,
): boolean {
  if (from === to) return true;
  if (actor.role === 'Admin') return true;
  const isAssignee = actor.id === task.assignee;
  const isAssigner = task.createdBy !== null && actor.id === task.createdBy;
  if (isAssignee && to === 'In Progress' && (from === 'To Do' || from === 'Re-Develop'))
    return true;
  if (isAssigner) {
    if (from === 'In Progress' && to === 'In Review') return true;
    if (from === 'In Review' && (to === 'Done' || to === 'Re-Develop')) return true;
    if (to === 'Cancel' && from !== 'Done') return true;
    if (from === 'To Do' && to === 'In Progress') return true;
  }
  return false;
}

/** Hours for one day log: >0 and at most 24, two decimals max. */
export function validHours(value: unknown): number {
  const hours = typeof value === 'number' ? value : NaN;
  if (!Number.isFinite(hours) || hours <= 0 || hours > 24)
    throw AppError.badRequest('hours must be greater than 0 and at most 24.');
  const rounded = Math.round(hours * 100) / 100;
  // e.g. 0.004 rounds to 0, which the DB CHECK (hours > 0) would 500 on.
  if (rounded <= 0) throw AppError.badRequest('hours must be at least 0.01.');
  return rounded;
}

export function validEstimate(value: unknown): number {
  if (value === undefined || value === null) return 0;
  const hours = typeof value === 'number' ? value : NaN;
  if (!Number.isFinite(hours) || hours < 0 || hours > 10000)
    throw AppError.badRequest('estimatedHours must be between 0 and 10000.');
  return Math.round(hours * 100) / 100;
}

export function taskStatus(value: unknown): TaskStatus {
  // 'Pending' is the pre-kanban name for the first column.
  if (value === 'Pending') return 'To Do';
  if (typeof value === 'string' && (TASK_STATUSES as readonly string[]).includes(value))
    return value as TaskStatus;
  throw AppError.badRequest(`status must be one of: ${TASK_STATUSES.join(', ')}.`);
}

export function taskPriority(value: unknown): TaskPriority {
  if (value === undefined || value === null) return 'Medium';
  if (typeof value === 'string' && (TASK_PRIORITIES as readonly string[]).includes(value))
    return value as TaskPriority;
  throw AppError.badRequest('priority must be Low, Medium or High.');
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
    code: (r.code as string) || 'TASK',
    description: r.description as string,
    status: r.status as ProjectStatus,
    taskCount: num(r.task_count),
    doneCount: num(r.done_count),
    loggedHours: num(r.logged_hours),
    // Team Leaders the HR Admin granted this project to.
    leaderIds: Array.isArray(r.leader_ids) ? (r.leader_ids as number[]) : [],
    leaderNames: Array.isArray(r.leader_names) ? (r.leader_names as string[]) : [],
    // True when this user may create/assign tasks in the project.
    canCreate: r.can_create === true,
  };
}
const PROJECT_SELECT = `SELECT p.*,
  (SELECT count(*) FROM hr_tasks t WHERE t.project_id=p.id) AS task_count,
  (SELECT count(*) FROM hr_tasks t WHERE t.project_id=p.id AND t.status='Done') AS done_count,
  (SELECT coalesce(sum(l.hours),0) FROM hr_time_logs l JOIN hr_tasks t ON t.id=l.task_id WHERE t.project_id=p.id) AS logged_hours,
  (SELECT coalesce(array_agg(a.employee_id ORDER BY e."FullName"), '{}') FROM hr_project_access a
     JOIN "Employees" e ON e."Id"=a.employee_id WHERE a.project_id=p.id) AS leader_ids,
  (SELECT coalesce(array_agg(e."FullName" ORDER BY e."FullName"), '{}') FROM hr_project_access a
     JOIN "Employees" e ON e."Id"=a.employee_id WHERE a.project_id=p.id) AS leader_names
  FROM hr_projects p`;

export async function isTeamLeader(user: TokenUser): Promise<boolean> {
  if (user.role === 'Admin') return true;
  const [row] = await db()`SELECT is_team_leader FROM "Employees" WHERE "Id"=${user.id}`;
  return row?.is_team_leader === true;
}

/** Admin: all projects. Team Leader: granted projects. Employee: own-task projects. */
export async function listProjects(user: TokenUser) {
  const rows =
    user.role === 'Admin'
      ? await db().query(`${PROJECT_SELECT} ORDER BY p.status, p.name`)
      : await db().query(
          `${PROJECT_SELECT}
           WHERE EXISTS (SELECT 1 FROM hr_project_access a WHERE a.project_id=p.id AND a.employee_id=$1)
              OR EXISTS (SELECT 1 FROM hr_tasks t WHERE t.project_id=p.id AND (t.assignee=$1 OR t.created_by=$1))
           ORDER BY p.name`,
          [user.id],
        );
  const leader = await isTeamLeader(user);
  return rows.map((r) => {
    const project = toProject(r);
    project.canCreate =
      user.role === 'Admin' || (leader && project.leaderIds.includes(user.id));
    return project;
  });
}

function projectCode(name: string, code: unknown): string {
  const raw = typeof code === 'string' && code.trim() ? code : name;
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
  return cleaned || 'TASK';
}

async function setProjectLeaders(admin: TokenUser, projectId: number, leaderIds: unknown) {
  if (!Array.isArray(leaderIds)) return;
  const ids = [...new Set(leaderIds.filter((v): v is number => typeof v === 'number'))];
  await db()`DELETE FROM hr_project_access WHERE project_id=${projectId}`;
  for (const id of ids) {
    const [employee] =
      await db()`SELECT 1 FROM "Employees" WHERE "Id"=${id} AND "IsActive" AND "Role"<>2`;
    if (!employee) throw AppError.badRequest('Selected team leader does not exist or is not active.');
    // Granting project access also marks the employee as a Team Leader.
    await db()`UPDATE "Employees" SET is_team_leader=true WHERE "Id"=${id}`;
    await db()`INSERT INTO hr_project_access (project_id, employee_id, granted_by)
      VALUES (${projectId}, ${id}, ${admin.id}) ON CONFLICT DO NOTHING`;
  }
}

export async function createProject(
  user: TokenUser,
  input: { name: string; code?: unknown; description: string; status: unknown; leaderIds?: unknown },
) {
  const rows = await db()`INSERT INTO hr_projects (name, code, description, status, created_by)
    VALUES (${input.name.trim()}, ${projectCode(input.name, input.code)}, ${input.description.trim()},
      ${projectStatus(input.status)}, ${user.id})
    RETURNING id`;
  await setProjectLeaders(user, rows[0].id as number, input.leaderIds);
  const [row] = await db().query(`${PROJECT_SELECT} WHERE p.id=$1`, [rows[0].id]);
  const project = toProject(row);
  project.canCreate = true;
  return project;
}

export async function updateProject(
  user: TokenUser,
  id: number,
  input: { name: string; code?: unknown; description: string; status: unknown; leaderIds?: unknown },
) {
  const rows = await db()`UPDATE hr_projects SET name=${input.name.trim()},
    code=${projectCode(input.name, input.code)},
    description=${input.description.trim()}, status=${projectStatus(input.status)}, updated_at=now()
    WHERE id=${id} RETURNING id`;
  if (!rows[0]) throw AppError.notFound('Project');
  await setProjectLeaders(user, id, input.leaderIds);
  const [row] = await db().query(`${PROJECT_SELECT} WHERE p.id=$1`, [id]);
  const project = toProject(row);
  project.canCreate = true;
  return project;
}

/** Employees a Team Leader/Admin may assign tasks to. */
export async function listAssignableEmployees(user: TokenUser) {
  if (user.role !== 'Admin' && !(await isTeamLeader(user))) throw AppError.forbidden();
  const rows = await db()`SELECT e."Id" AS id, e."FullName" AS name, d."Name" AS department_name,
      e.is_team_leader
    FROM "Employees" e LEFT JOIN "Departments" d ON d."Id"=e."DepartmentId"
    WHERE e."IsActive" AND e."Role"<>2 ORDER BY e."FullName"`;
  return rows.map((r) => ({
    id: r.id as number,
    fullName: r.name as string,
    departmentName: (r.department_name as string | null) ?? null,
    isTeamLeader: r.is_team_leader === true,
  }));
}

// --- Tasks ------------------------------------------------------------------
function toTask(r: Record<string, unknown>) {
  return {
    id: r.id as number,
    taskKey: (r.task_key as string) || `TASK-${r.id}`,
    projectId: r.project_id as number,
    projectName: r.project_name as string,
    title: r.title as string,
    description: r.description as string,
    assigneeId: r.assignee as number,
    assigneeName: r.assignee_name as string,
    departmentName: (r.department_name as string | null) ?? null,
    reporterId: (r.created_by as number | null) ?? null,
    reporterName: (r.reporter_name as string | null) ?? null,
    reportToId: (r.report_to as number | null) ?? null,
    reportToName: (r.report_to_name as string | null) ?? null,
    status: r.status as TaskStatus,
    priority: (r.priority as TaskPriority) || 'Medium',
    taskType: (r.task_type as string) || 'Project Task',
    acceptance: (r.acceptance as string) || 'Pending',
    isFrozen: r.is_frozen === true,
    assignedAt: r.assigned_at ? new Date(r.assigned_at as string).toISOString() : null,
    deadline: dateText(r.deadline_text ?? r.deadline),
    estimatedHours: num(r.estimated_hours),
    loggedHours: num(r.logged_hours),
  };
}
// deadline/work_date are cast to text: the Neon driver parses date columns
// into local-midnight Date objects, which shift a day under a non-UTC TZ.
const TASK_SELECT = `SELECT t.*, t.deadline::text AS deadline_text, p.name AS project_name,
  e."FullName" AS assignee_name, d."Name" AS department_name,
  rep."FullName" AS reporter_name, rt."FullName" AS report_to_name,
  (SELECT coalesce(sum(l.hours),0) FROM hr_time_logs l WHERE l.task_id=t.id) AS logged_hours
  FROM hr_tasks t JOIN hr_projects p ON p.id=t.project_id
  JOIN "Employees" e ON e."Id"=t.assignee
  LEFT JOIN "Departments" d ON d."Id"=e."DepartmentId"
  LEFT JOIN "Employees" rep ON rep."Id"=t.created_by
  LEFT JOIN "Employees" rt ON rt."Id"=t.report_to`;

async function findTask(id: number) {
  const [row] = await db().query(`${TASK_SELECT} WHERE t.id=$1`, [id]);
  if (!row) throw AppError.notFound('Task');
  return row;
}

/** May this user see the task at all? Admin, assignee, assigner, or a
 *  Team Leader with access to the task's project. */
async function canSeeTask(user: TokenUser, task: Record<string, unknown>): Promise<boolean> {
  if (user.role === 'Admin') return true;
  if (task.assignee === user.id || task.created_by === user.id || task.report_to === user.id)
    return true;
  const [access] = await db()`SELECT 1 FROM hr_project_access
    WHERE project_id=${task.project_id as number} AND employee_id=${user.id}`;
  return !!access;
}

export async function listTasks(
  user: TokenUser,
  filters: { status?: string | null; projectId?: string | null; employeeId?: string | null },
) {
  const status =
    filters.status && (TASK_STATUSES as readonly string[]).includes(filters.status)
      ? filters.status
      : filters.status === 'Pending'
        ? 'To Do'
        : null;
  const projectId = filters.projectId ? Number(filters.projectId) || null : null;
  const employeeId = filters.employeeId ? Number(filters.employeeId) || null : null;
  // Visibility: Admin sees all; others see own, assigned-by-me, and tasks in
  // projects the HR Admin granted them. employeeId only narrows within that.
  const rows = await db().query(
    `${TASK_SELECT}
     WHERE ($1::text IS NULL OR t.status=$1)
       AND ($2::int IS NULL OR t.project_id=$2)
       AND ($3::int IS NULL OR t.assignee=$3)
       AND ($4::boolean OR t.assignee=$5 OR t.created_by=$5 OR t.report_to=$5
            OR EXISTS (SELECT 1 FROM hr_project_access a
                       WHERE a.project_id=t.project_id AND a.employee_id=$5))
     ORDER BY t.deadline NULLS LAST, t.id DESC`,
    [status, projectId, employeeId, user.role === 'Admin', user.id],
  );
  return rows.map(toTask);
}

export interface TaskInput {
  projectId: number;
  title: string;
  description: string;
  assigneeId: number;
  status: unknown;
  priority?: unknown;
  taskType?: string;
  reportToId?: number | null;
  isFrozen?: boolean;
  deadline: string | null;
  estimatedHours: unknown;
}

async function checkTaskRefs(input: TaskInput) {
  const [project] = await db()`SELECT code FROM hr_projects WHERE id=${input.projectId}`;
  if (!project) throw AppError.badRequest('Selected project does not exist.');
  const [employee] =
    await db()`SELECT 1 FROM "Employees" WHERE "Id"=${input.assigneeId} AND "IsActive" AND "Role"<>2`;
  if (!employee) throw AppError.badRequest('Selected employee does not exist or is not active.');
  if (input.reportToId != null) {
    const [reportTo] =
      await db()`SELECT 1 FROM "Employees" WHERE "Id"=${input.reportToId} AND "IsActive" AND "Role"<>2`;
    if (!reportTo) throw AppError.badRequest('Selected report-to person does not exist.');
  }
  if (input.deadline !== null && !isDateOnly(input.deadline))
    throw AppError.badRequest('deadline must be yyyy-MM-dd.');
  return project.code as string;
}

/** Only Admin, or a Team Leader granted this project, may create tasks. */
async function requireCreateAccess(user: TokenUser, projectId: number) {
  if (user.role === 'Admin') return;
  if (!(await isTeamLeader(user))) throw AppError.forbidden();
  const [access] = await db()`SELECT 1 FROM hr_project_access
    WHERE project_id=${projectId} AND employee_id=${user.id}`;
  if (!access) throw AppError.forbidden();
}

export async function createTask(user: TokenUser, input: TaskInput) {
  await requireCreateAccess(user, input.projectId);
  const code = await checkTaskRefs(input);
  const status = taskStatus(input.status ?? 'To Do');
  const rows = await db()`INSERT INTO hr_tasks
      (project_id, title, description, assignee, created_by, report_to, status, priority,
       task_type, is_frozen, deadline, estimated_hours, assigned_at, completed_at)
    VALUES (${input.projectId}, ${input.title.trim()}, ${input.description.trim()}, ${input.assigneeId},
      ${user.id}, ${input.reportToId ?? user.id}, ${status}, ${taskPriority(input.priority)},
      ${(input.taskType || 'Project Task').slice(0, 60)}, ${input.isFrozen === true},
      ${input.deadline}, ${validEstimate(input.estimatedHours)}, now(),
      ${status === 'Done' ? new Date().toISOString() : null})
    RETURNING id`;
  const id = rows[0].id as number;
  await db()`UPDATE hr_tasks SET task_key=${`${code || 'TASK'}-${id}`} WHERE id=${id}`;
  return toTask(await findTask(id));
}

/**
 * Edits: Admin everything; assigner (Team Leader who assigned) edits own
 * tasks; assignee only accepts and moves To Do/Re-Develop -> In Progress.
 * Status changes always go through canTransition.
 */
export async function updateTask(user: TokenUser, id: number, body: Record<string, unknown>) {
  const existing = await findTask(id);
  if (!(await canSeeTask(user, existing))) throw AppError.forbidden();
  const isAssigner = existing.created_by === user.id;
  const canEdit = user.role === 'Admin' || isAssigner;

  // Acceptance: only the assignee accepts/rejects their own task.
  if (body.acceptance !== undefined && !canEdit) {
    if (existing.assignee !== user.id) throw AppError.forbidden();
    if (body.acceptance !== 'Accepted' && body.acceptance !== 'Rejected')
      throw AppError.badRequest('acceptance must be Accepted or Rejected.');
    await db()`UPDATE hr_tasks SET acceptance=${body.acceptance}, updated_at=now() WHERE id=${id}`;
    if (body.status === undefined) return toTask(await findTask(id));
  }

  if (!canEdit) {
    if (existing.assignee !== user.id) throw AppError.forbidden();
    const status = taskStatus(body.status);
    if (
      !canTransition(user, { assignee: existing.assignee as number, createdBy: existing.created_by as number | null },
        existing.status as TaskStatus, status)
    )
      throw AppError.forbidden();
    await db()`UPDATE hr_tasks SET status=${status}, acceptance='Accepted', updated_at=now()
      WHERE id=${id}`;
    return toTask(await findTask(id));
  }

  const input: TaskInput = {
    projectId: typeof body.projectId === 'number' ? body.projectId : (existing.project_id as number),
    title: typeof body.title === 'string' && body.title.trim() ? body.title : (existing.title as string),
    description: typeof body.description === 'string' ? body.description : (existing.description as string),
    assigneeId: typeof body.assigneeId === 'number' ? body.assigneeId : (existing.assignee as number),
    status: body.status ?? existing.status,
    priority: body.priority ?? existing.priority,
    taskType: typeof body.taskType === 'string' ? body.taskType : (existing.task_type as string),
    reportToId:
      body.reportToId === undefined ? (existing.report_to as number | null) : (body.reportToId as number | null),
    isFrozen: typeof body.isFrozen === 'boolean' ? body.isFrozen : existing.is_frozen === true,
    deadline:
      body.deadline === undefined
        ? dateText(existing.deadline_text ?? existing.deadline)
        : (body.deadline as string | null),
    estimatedHours: body.estimatedHours ?? num(existing.estimated_hours),
  };
  // A Team Leader moving a task to another project needs access there too.
  if (input.projectId !== existing.project_id) await requireCreateAccess(user, input.projectId);
  await checkTaskRefs(input);
  const status = taskStatus(input.status);
  if (
    !canTransition(user, { assignee: existing.assignee as number, createdBy: existing.created_by as number | null },
      existing.status as TaskStatus, status)
  )
    throw AppError.forbidden();
  await db()`UPDATE hr_tasks SET project_id=${input.projectId}, title=${input.title.trim()},
    description=${input.description.trim()}, assignee=${input.assigneeId}, status=${status},
    priority=${taskPriority(input.priority)}, task_type=${(input.taskType || 'Project Task').slice(0, 60)},
    report_to=${input.reportToId}, is_frozen=${input.isFrozen === true},
    deadline=${input.deadline}, estimated_hours=${validEstimate(input.estimatedHours)},
    completed_at=${status === 'Done' ? (existing.completed_at ?? new Date().toISOString()) : null},
    updated_at=now() WHERE id=${id}`;
  return toTask(await findTask(id));
}

export async function deleteTask(user: TokenUser, id: number) {
  const existing = await findTask(id);
  if (user.role !== 'Admin' && existing.created_by !== user.id) throw AppError.forbidden();
  await db()`DELETE FROM hr_tasks WHERE id=${id}`;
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
    workDate: dateText(r.work_date_text ?? r.work_date) as string,
    hours: num(r.hours),
    note: r.note as string,
  };
}
const LOG_SELECT = `SELECT l.*, l.work_date::text AS work_date_text, t.title AS task_title, t.project_id, p.name AS project_name,
  e."FullName" AS employee_name
  FROM hr_time_logs l JOIN hr_tasks t ON t.id=l.task_id
  JOIN hr_projects p ON p.id=t.project_id JOIN "Employees" e ON e."Id"=l.employee`;

export async function listTaskLogs(user: TokenUser, taskId: number) {
  const task = await findTask(taskId);
  if (!(await canSeeTask(user, task))) throw AppError.forbidden();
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
  const employeeId = query.employeeId ? Number(query.employeeId) || null : null;
  // Admin: everyone. Team Leader: own logs + tasks they assigned/granted
  // projects. Employee: own logs only (employeeId cannot widen this).
  const rows = await db().query(
    `${LOG_SELECT} WHERE l.work_date BETWEEN $1 AND $2
       AND ($3::int IS NULL OR l.employee=$3)
       AND ($4::boolean OR l.employee=$5 OR t.created_by=$5 OR t.report_to=$5
            OR EXISTS (SELECT 1 FROM hr_project_access a
                       WHERE a.project_id=t.project_id AND a.employee_id=$5))
     ORDER BY l.work_date, e."FullName", p.name, t.title`,
    [period.from, period.to, employeeId, user.role === 'Admin', user.id],
  );
  const entries = rows.map(toEntry);
  return { ...period, entries, ...summarize(entries) };
}
