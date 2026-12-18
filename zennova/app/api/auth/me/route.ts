import { getMe } from '@/lib/account';
import { requireUser } from '@/lib/auth';
import { handler, json, preflight } from '@/lib/http';

export const OPTIONS = preflight;
export const GET = handler(async (req) => {
  const user = await requireUser(req, undefined, true);
  return json(req, await getMe(user.id));
});
