import { getMine, currentAttendance } from '@/lib/attendance';
import { requireUser } from '@/lib/auth';
import { handler, json, preflight } from '@/lib/http';

export const OPTIONS = preflight;
export const GET = handler(async (req) => {
  const user = await requireUser(req);
  if (new URL(req.url).searchParams.has('current'))
    return json(req, await currentAttendance(user.id));
  const month = new URL(req.url).searchParams.get('month');
  return json(req, await getMine(user.id, month));
});
