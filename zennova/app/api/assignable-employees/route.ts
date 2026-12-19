import { requireUser } from '@/lib/auth';
import { handler, json, preflight } from '@/lib/http';
import { listAssignableEmployees } from '@/lib/timesheet';

export const OPTIONS = preflight;

// Admin / Team Leader only (checked in listAssignableEmployees).
export const GET = handler(async (req) => {
  const user = await requireUser(req, ['Admin', 'Employee']);
  return json(req, await listAssignableEmployees(user));
});
