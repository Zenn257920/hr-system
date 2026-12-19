import { requireUser } from '@/lib/auth';
import { handler, json, noContent, pathId, preflight, readBody } from '@/lib/http';
import { deleteTask, updateTask } from '@/lib/timesheet';

export const OPTIONS = preflight;

export const PATCH = handler(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser(req, ['Admin', 'Employee']);
  const body = await readBody(req);
  return json(req, await updateTask(user, pathId((await ctx.params).id), body));
});

export const DELETE = handler(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser(req, ['Admin', 'Employee']);
  await deleteTask(user, pathId((await ctx.params).id));
  return noContent(req);
});
