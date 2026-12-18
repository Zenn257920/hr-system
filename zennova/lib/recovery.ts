import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { db } from './db';
import { AppError } from './errors';
import { digest } from './session';

export async function forgot(email: string) {
  const { RESET_WEBHOOK, RESET_WEBHOOK_KEY, APP_ORIGIN } = process.env;
  if (
    !RESET_WEBHOOK?.startsWith('https://') ||
    !RESET_WEBHOOK_KEY ||
    !APP_ORIGIN?.startsWith('https://')
  )
    return;
  const token = randomBytes(32).toString('hex');
  const rows =
    await db()`UPDATE "Employees" SET "ResetDigest"=${digest(token)},"ResetUntil"=now()+interval '20 minutes' WHERE "Email"=${email} AND "IsActive" RETURNING "Id"`;
  if (!rows.length) return;
  const result = await fetch(RESET_WEBHOOK, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + RESET_WEBHOOK_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, link: new URL('/login#reset=' + token, APP_ORIGIN).href }),
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  if (!result.ok) throw Error('Delivery failed');
}
export async function reset(token: string, password: string) {
  const invalid = AppError.badRequest('This reset link is invalid or expired. Request a new link.');
  if (!/^[a-f0-9]{64}$/.test(token)) throw invalid;
  const hash = digest(token);
  const sql = db();
  const rows =
    await sql`SELECT 1 FROM "Employees" WHERE "ResetDigest"=${hash} AND "ResetUntil">now() AND "IsActive"`;
  if (!rows.length) throw invalid;
  const passwordHash = await bcrypt.hash(password, 11);
  const result =
    await sql`UPDATE "Employees" SET "PasswordHash"=${passwordHash},"Version"="Version"+1,"ResetDigest"=NULL,"ResetUntil"=NULL WHERE "ResetDigest"=${hash} AND "IsActive" AND "ResetUntil">now() RETURNING "Id"`;
  if (!result.length) throw invalid;
}
