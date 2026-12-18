import { requireUser } from '@/lib/auth';
import { handler, json, readBody, requiredString, pathId, preflight } from '@/lib/http';
import { reviewLeave } from '@/lib/leave';

export const OPTIONS = preflight;
type Ctx = { params: Promise<{ id: string }> };

export const PATCH = handler(async (req, ctx: Ctx) => {
  const user = await requireUser(req, 'Admin');
  return json(
    req,
    await reviewLeave(
      user.id,
      pathId((await ctx.params).id),
      2,
      requiredString(await readBody(req), 'reason', { max: 300 }),
    ),
  );
});
