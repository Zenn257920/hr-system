import { requireUser } from '@/lib/auth';
import { handler, json, pathId } from '@/lib/http';
import { getMine } from '@/lib/attendance';
import { getMyLeave } from '@/lib/leave';
import { policy } from '@/lib/policy';
export const GET = handler(async (req, ctx: { params: Promise<{ id: string }> }) => {
  await requireUser(req, 'Admin');
  const id = pathId((await ctx.params).id);
  const [attendance, leave, p] = await Promise.all([
    getMine(id, new URL(req.url).searchParams.get('month')),
    getMyLeave(id),
    policy(),
  ]);
  return json(req, { attendance, leave, allowances: p.allowances });
});
