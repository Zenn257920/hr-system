import { requireUser } from '@/lib/auth';
import { AppError } from '@/lib/errors';
import { handler, json, optionalString, preflight, readBody, requiredString } from '@/lib/http';
import { createTask, listTasks } from '@/lib/timesheet';

export const OPTIONS = preflight;

export const GET = handler(async (req) => {
  const user = await requireUser(req, ['Admin', 'Employee']);
  const q = new URL(req.url).searchParams;
  return json(req, await listTasks(user, {
    status: q.get('status'),
    projectId: q.get('projectId'),
    employeeId: q.get('employeeId'),
  }));
});

export const POST = handler(async (req) => {
  // Admin, or a Team Leader granted the project (checked in createTask).
  const user = await requireUser(req, ['Admin', 'Employee']);
  const body = await readBody(req);
  if (typeof body.projectId !== 'number' || typeof body.assigneeId !== 'number')
    throw AppError.badRequest('projectId and assigneeId are required.');
  const created = await createTask(user, {
    projectId: body.projectId,
    title: requiredString(body, 'title', { max: 300 }),
    description: optionalString(body, 'description', 2000),
    assigneeId: body.assigneeId,
    status: body.status,
    priority: body.priority,
    taskType: typeof body.taskType === 'string' ? body.taskType : undefined,
    reportToId: typeof body.reportToId === 'number' ? body.reportToId : null,
    isFrozen: body.isFrozen === true,
    deadline: typeof body.deadline === 'string' && body.deadline ? body.deadline : null,
    estimatedHours: body.estimatedHours,
  });
  return json(req, created, 201);
});
