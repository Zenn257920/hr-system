import { getForDate } from '@/lib/attendance';
import { requireUser } from '@/lib/auth';
import { AppError } from '@/lib/errors';
import { handler, json, preflight } from '@/lib/http';
import { isDateOnly, yangonToday } from '@/lib/time';

export const OPTIONS = preflight;
export const GET = handler(async (req) => {
  await requireUser(req, 'Admin');
  const q = new URL(req.url).searchParams;
  const date = q.get('date') ?? yangonToday();
  if (!isDateOnly(date)) throw AppError.badRequest('date must be yyyy-MM-dd.');
  return json(req, await getForDate(date, q.get('status')));
});
