import { scan } from '@/lib/attendance';
import { requireUser } from '@/lib/auth';
import { handler, json, preflight, readBody, requiredString } from '@/lib/http';

export const OPTIONS = preflight;
export const POST = handler(async (req) => {
  const user = await requireUser(req);
  const body = await readBody(req);
  return json(req, await scan(user.id, requiredString(body, 'token')));
});
