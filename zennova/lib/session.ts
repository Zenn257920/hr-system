import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { db } from './db';
import { createToken } from './auth';
import { toCurrentUser } from './mappers';
import { AppError } from './errors';
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const ttl = 12 * 3600;
const name = process.env.NODE_ENV === 'production' ? '__Host-hr-refresh' : 'hr-refresh';
function cookie(secret: string) {
  return (
    name +
    '=' +
    secret +
    '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
    (secret ? ttl : 0) +
    (process.env.NODE_ENV === 'production' ? '; Secure' : '')
  );
}
export function sameOrigin(req: Request) {
  const origin = req.headers.get('origin');
  if (!origin?.match(/^https?:\/\//)) throw AppError.forbidden();
  if (
    !origin ||
    new URL(origin).host !== req.headers.get('host') ||
    req.headers.get('x-hr-session') !== '1'
  )
    throw AppError.forbidden();
}
async function response(employee: Record<string, unknown>, sid: string, secret?: string) {
  const user = toCurrentUser(employee);
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  if (secret) headers.set('Set-Cookie', cookie(secret));
  return Response.json({ ...(await createToken(user, sid)), user }, { headers });
}
export async function beginSession(employee: Record<string, unknown>) {
  const sid = randomUUID(),
    secret = randomBytes(32).toString('hex');
  await db()`INSERT INTO hr_sessions VALUES(${sid},${digest(secret)},${employee.Id as number},${employee.Version as number},now()+${ttl}*interval '1 second')`;
  return response(employee, sid, secret);
}
export async function resume(req: Request, logout = false) {
  sameOrigin(req);
  const hash = digest(
    req.headers
      .get('cookie')
      ?.split(/; */)
      .find((v) => v.startsWith(name + '='))
      ?.slice(name.length + 1) || '',
  );
  if (logout) {
    await db()`DELETE FROM hr_sessions WHERE digest=${hash} OR expires<=now()`;
    return new Response(null, { status: 204, headers: { 'Set-Cookie': cookie('') } });
  }
  const [e] =
    await db()`SELECT e.*,h.id AS sid,d."Name" AS "DepartmentName" FROM hr_sessions h JOIN "Employees" e ON e."Id"=h.employee LEFT JOIN "Departments" d ON d."Id"=e."DepartmentId" WHERE h.digest=${hash} AND h.expires>now() AND e."IsActive" AND e."Version"=h.version`;
  if (!e) throw AppError.unauthorized('Session expired. Please sign in again.');
  return response(e, e.sid);
}
export async function limit(key: string, max: number) {
  const [row] =
    await db()`INSERT INTO hr_limits VALUES(${digest(key)},1,now()+interval '15 minutes') ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN hr_limits.until_time<=now() THEN 1 ELSE hr_limits.hits+1 END,until_time=CASE WHEN hr_limits.until_time<=now() THEN excluded.until_time ELSE hr_limits.until_time END RETURNING hits`;
  if (row.hits > max)
    throw new AppError(429, 'Too many attempts', 'Please wait 15 minutes before trying again.');
}
