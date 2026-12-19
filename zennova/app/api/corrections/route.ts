import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { handler, json, readBody, requiredString, pathId, noContent } from '@/lib/http';
import { AppError } from '@/lib/errors';
import { isDateOnly, yangonToday } from '@/lib/time';
export const GET = handler(async (req) => {
  const u = await requireUser(req);
  return json(
    req,
    await db()`SELECT c.id,c.day::text AS day,c.reason,c.state,c.decision,c.employee,e."FullName" AS name FROM hr_corrections c JOIN "Employees" e ON e."Id"=c.employee WHERE (${u.role === 'Admin'} AND c.state='Pending') OR c.employee=${u.id} ORDER BY c.created DESC LIMIT 100`,
  );
});
export const POST = handler(async (req) => {
  const u = await requireUser(req, 'Employee'),
    body = await readBody(req);
  const day = requiredString(body, 'day'),
    reason = requiredString(body, 'reason', { max: 300 });
  if (!isDateOnly(day) || day > yangonToday())
    throw AppError.badRequest('Choose today or a past date.');
  const rows =
    await db()`INSERT INTO hr_corrections(employee,day,reason) VALUES(${u.id},${day},${reason}) ON CONFLICT DO NOTHING RETURNING id`;
  if (!rows.length) throw AppError.conflict('An open request already exists.');
  return noContent(req);
});
export const PATCH = handler(async (req) => {
  const u = await requireUser(req, 'Admin'),
    body = await readBody(req);
  const id = pathId(String(body.id)),
    reason = requiredString(body, 'reason', { max: 300 });
  const state = body.approve === true ? 'Approved' : 'Rejected';
  const rows =
    await db()`UPDATE hr_corrections c SET reviewer=${u.id},state=${state},decision=${reason} WHERE c.id=${id} AND state='Pending' AND (${state}='Rejected' OR EXISTS(SELECT 1 FROM "AttendanceRecords" a JOIN "AuditLogs" l ON a."Id"=l."AttendanceRecordId" WHERE a."EmployeeId"=c.employee AND a."WorkDate"=c.day AND l."CreatedAtUtc">=c.created)) RETURNING id`;
  if (!rows.length)
    throw AppError.conflict(
      'Apply the correction before approval, or check whether it was already reviewed.',
    );
  return noContent(req);
});
