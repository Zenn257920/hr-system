import { requireUser } from '@/lib/auth';
import { handler, json, optionalString, preflight, readBody, requiredString } from '@/lib/http';
import { createProject, listProjects } from '@/lib/timesheet';

export const OPTIONS = preflight;

export const GET = handler(async (req) => {
  const user = await requireUser(req, ['Admin', 'Employee']);
  return json(req, await listProjects(user));
});

export const POST = handler(async (req) => {
  const user = await requireUser(req, 'Admin');
  const body = await readBody(req);
  const created = await createProject(user, {
    name: requiredString(body, 'name', { max: 200 }),
    code: body.code,
    description: optionalString(body, 'description', 1000),
    status: body.status,
    leaderIds: body.leaderIds,
  });
  return json(req, created, 201);
});
