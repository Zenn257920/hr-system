import { getForDate } from '@/lib/attendance';
import { requireUser } from '@/lib/auth';
import { handler, json, preflight } from '@/lib/http';
import { yangonToday } from '@/lib/time';

export const OPTIONS = preflight;
export const GET = handler(async (req) => {
  await requireUser(req, 'Admin');
  const status = new URL(req.url).searchParams.get('status');
  return json(req, await getForDate(yangonToday(), status));
});
