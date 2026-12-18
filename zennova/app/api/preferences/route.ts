import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { handler, json, noContent, readBody } from '@/lib/http';
export const GET = handler(async (req) => {
  const u = await requireUser(req);
  const [row] =
    await db()`SELECT "NotifyEmail" AS email,"NotifyTelegram" AS telegram FROM "Employees" WHERE "Id"=${u.id}`;
  return json(req, {
    ...row,
    enabled: Boolean(process.env.NOTIFY_WEBHOOK?.startsWith('https://') && process.env.NOTIFY_KEY),
  });
});
export const PUT = handler(async (req) => {
  const u = await requireUser(req),
    b = await readBody(req);
  await db()`UPDATE "Employees" SET "NotifyEmail"=${b.email === true},"NotifyTelegram"=${b.telegram === true} WHERE "Id"=${u.id}`;
  return noContent(req);
});
