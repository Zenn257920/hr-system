import { requireUser } from '@/lib/auth';
import { handler, json, preflight } from '@/lib/http';
import { getMyLeave } from '@/lib/leave';

export const OPTIONS = preflight;
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  return json(req, await getMyLeave(user.id));
});
