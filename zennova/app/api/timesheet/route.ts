import { requireUser } from '@/lib/auth';
import { handler, json, preflight } from '@/lib/http';
import { getTimesheet } from '@/lib/timesheet';

export const OPTIONS = preflight;

export const GET = handler(async (req) => {
  const user = await requireUser(req, ['Admin', 'Employee']);
  const q = new URL(req.url).searchParams;
  return json(req, await getTimesheet(user, {
    mode: q.get('mode'),
    date: q.get('date'),
    employeeId: q.get('employeeId'),
  }));
});
