import { requireUser } from '@/lib/auth';
import { handler, noContent, pathId, preflight } from '@/lib/http';
import { deleteTimeLog } from '@/lib/timesheet';

export const OPTIONS = preflight;

export const DELETE = handler(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const user = await requireUser(req, ['Admin', 'Employee']);
  await deleteTimeLog(user, pathId((await ctx.params).id));
  return noContent(req);
});
