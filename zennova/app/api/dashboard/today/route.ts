import { requireUser } from '@/lib/auth';
import { getDashboardToday } from '@/lib/dashboard';
import { handler, json, preflight } from '@/lib/http';

export const OPTIONS = preflight;
export const GET = handler(async (req) => {
  await requireUser(req, 'Admin');
  return json(req, await getDashboardToday(new URL(req.url).searchParams.get('view')));
});
