import { requireUser } from '@/lib/auth';
import { listDepartments } from '@/lib/employees';
import { handler, json, preflight } from '@/lib/http';

export const OPTIONS = preflight;
export const GET = handler(async (req) => {
  await requireUser(req);
  return json(req, await listDepartments());
});
