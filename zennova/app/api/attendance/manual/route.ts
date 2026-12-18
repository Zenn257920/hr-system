import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { handler, json, readBody, requiredString, pathId } from '@/lib/http';
import { AppError } from '@/lib/errors';
import { isDateOnly, yangonToday } from '@/lib/time';
export const POST = handler(async (req) => {
  const u = await requireUser(req, 'Admin'),
    body = await readBody(req);
  const day = requiredString(body, 'workDate'),
    id = pathId(String(body.employeeId)),
    reason = requiredString(body, 'reason', { max: 300 });
  const start = new Date(requiredString(body, 'checkInUtc')),
    end = body.checkOutUtc ? new Date(String(body.checkOutUtc)) : null;
  if (
    !isDateOnly(day) ||
    !Number.isFinite(start.getTime()) ||
    yangonToday(start) !== day ||
    start.getTime() > Date.now() ||
    (end && (!Number.isFinite(end.getTime()) || end < start || end.getTime() > Date.now())) ||
    !['Present', 'Late'].includes(String(body.status))
  )
    throw AppError.badRequest('Enter valid past punches and select Present or Late.');
  const rows =
    await db()`WITH added AS(INSERT INTO "AttendanceRecords" ("EmployeeId","WorkDate","CheckInUtc","CheckOutUtc","Status","UpdatedAtUtc")
 VALUES(${id},${day},${start.toISOString()},${end?.toISOString() ?? null},${body.status === 'Late' ? 1 : 0},now()) ON CONFLICT DO NOTHING RETURNING *)
 INSERT INTO "AuditLogs" ("AdminId","AttendanceRecordId","Action","OldValue","NewValue","Reason","CreatedAtUtc")
 SELECT ${u.id},"Id",'CorrectAttendance','No record',row_to_json(added)::text,${reason},now() FROM added RETURNING "AttendanceRecordId"`;
  if (!rows.length) throw AppError.conflict('Record already exists. Reload attendance.');
  return json(req, { id: rows[0].AttendanceRecordId });
});
