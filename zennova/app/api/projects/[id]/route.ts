import { requireUser } from '@/lib/auth';
import { handler, json, optionalString, pathId, preflight, readBody, requiredString } from '@/lib/http';
import { updateProject } from '@/lib/timesheet';

export const OPTIONS = preflight;

export const PATCH = handler(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser(req, 'Admin');
  const body = await readBody(req);
  const updated = await updateProject(user, pathId((await ctx.params).id), {
    name: requiredString(body, 'name', { max: 200 }),
    code: body.code,
    description: optionalString(body, 'description', 1000),
    status: body.status,
    leaderIds: body.leaderIds,
  });
  return json(req, updated);
});
