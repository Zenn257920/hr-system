import { requireUser } from '@/lib/auth';
import { handler, json, optionalString, pathId, preflight, readBody, requiredString } from '@/lib/http';
import { updateProject } from '@/lib/timesheet';

export const OPTIONS = preflight;

export const PATCH = handler(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await requireUser(req, 'Admin');
  const body = await readBody(req);
  const updated = await updateProject(pathId((await ctx.params).id), {
    name: requiredString(body, 'name', { max: 200 }),
    description: optionalString(body, 'description', 1000),
    status: body.status,
  });
  return json(req, updated);
});
