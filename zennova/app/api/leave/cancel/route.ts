import { handler, noContent, pathId } from '@/lib/http';
import { requireUser } from '@/lib/auth';
import { cancel } from '@/lib/leave';
export const POST = handler(async (req) => {
  const u = await requireUser(req);
  await cancel(pathId(new URL(req.url).searchParams.get('id') || ''), u.id);
  return noContent(req);
});
