import { requireUser } from '@/lib/auth';
import { handler, json, optionalString, pathId, preflight, readBody, requiredString } from '@/lib/http';
import { listTaskLogs, logTime } from '@/lib/timesheet';

export const OPTIONS = preflight;

export const GET = handler(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser(req, ['Admin', 'Employee']);
  return json(req, await listTaskLogs(user, pathId((await ctx.params).id)));
});

export const POST = handler(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser(req, ['Admin', 'Employee']);
  const body = await readBody(req);
  const created = await logTime(user, pathId((await ctx.params).id), {
    workDate: requiredString(body, 'workDate', { max: 10 }),
    hours: body.hours,
    note: optionalString(body, 'note', 500),
  });
  return json(req, created, 201);
});
