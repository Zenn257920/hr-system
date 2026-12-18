import { notifyLeave } from './notify';
import { policy, scheduleFields } from './policy';
import { type Schedule, scheduled } from './schedule';
import { addDays, zone } from './time';
import { db } from './db';
import { LEAVE_STATUSES, LEAVE_TYPES, enumValue } from './enums';
import { AppError } from './errors';
import { toLeave } from './mappers';

const WITH_EMPLOYEE = `
  SELECT l.*,l."StartDate"::text AS "FirstDay",l."EndDate"::text AS "LastDay", e."FullName" AS "EmployeeName"
  FROM "LeaveRequests" l
  JOIN "Employees" e ON e."Id" = l."EmployeeId"`;

async function findLeave(id: number) {
  const rows = await db().query(`${WITH_EMPLOYEE} WHERE l."Id" = $1`, [id]);
  if (!rows[0]) throw AppError.notFound('Leave request');
  return rows[0];
}

export async function createLeave(
  employeeId: number,
  input: { startDate: string; endDate: string; type: unknown; half?: string; reason: string },
) {
  if (input.endDate < input.startDate) {
    throw AppError.badRequest('End date cannot be earlier than start date.');
  }
  const sql = db(),
    p = await policy();
  const name = input.type ?? 'Annual';
  if (typeof name !== 'string' || !Object.hasOwn(p.allowances, name))
    throw AppError.badRequest('Invalid leave type.');
  const type = enumValue(LEAVE_TYPES, name) ?? 4;
  if (
    input.endDate > addDays(input.startDate, 365) ||
    (input.half && (!['AM', 'PM'].includes(input.half) || input.startDate !== input.endDate))
  )
    throw AppError.badRequest('Choose one date for half days and up to 366 days for full days.');
  const [e] = await sql.query('SELECT ' + scheduleFields + ' WHERE e."Id"=$2', [zone, employeeId]);
  let units = 0;
  for (let d = input.startDate; d <= input.endDate; d = addDays(d, 1))
    if (scheduled(e as Schedule, d, p)) units += input.half ? 0.5 : 1;
  if (!units || input.startDate < e.joined || (e.ended && input.endDate > e.ended))
    throw AppError.badRequest('Select working days within your employment period.');
  const [, rows] = await sql.transaction([
    sql`SELECT "Id" FROM "Employees" WHERE "Id"=${employeeId} FOR UPDATE`,
    sql`INSERT INTO "LeaveRequests" ("EmployeeId","StartDate","EndDate","Type","Reason","Status","CreatedAtUtc","Units","Half","LeaveName")
 SELECT ${employeeId},${input.startDate}::date,${input.endDate}::date,${type},${input.reason.trim()},0,now(),${units},${input.half || null},${name}
 WHERE NOT EXISTS(SELECT 1 FROM "LeaveRequests" WHERE "EmployeeId"=${employeeId} AND "Status" IN (0,1) AND "StartDate"<=${input.endDate} AND "EndDate">=${input.startDate}) RETURNING "Id"`,
  ]);
  if (!rows.length) throw AppError.conflict('Leave already requested for these dates.');
  return toLeave(await findLeave(rows[0].Id as number));
}

export async function getMyLeave(employeeId: number) {
  const rows = await db().query(`${WITH_EMPLOYEE} WHERE l."EmployeeId" = $1 ORDER BY l."Id" DESC`, [
    employeeId,
  ]);
  return rows.map(toLeave);
}

export async function getAllLeave(statusName?: string | null) {
  let status: number | null = null;
  if (statusName) {
    const parsed = enumValue(LEAVE_STATUSES, statusName);
    if (parsed === undefined) throw AppError.badRequest('Status is not valid.');
    status = parsed;
  }
  const rows = await db().query(
    `${WITH_EMPLOYEE}
     WHERE ($1::int IS NULL OR l."Status" = $1)
     ORDER BY l."Id" DESC`,
    [status],
  );
  return rows.map(toLeave);
}

export async function reviewLeave(adminId: number, id: number, decision: 1 | 2, reason: string) {
  const l = await findLeave(id),
    sql = db(),
    p = await policy();
  const name = l.LeaveName ?? LEAVE_TYPES[l.Type];
  const cap = p.allowances[name] ?? null;
  const [, rows] = await sql.transaction([
    sql`SELECT "Id" FROM "Employees" WHERE "Id"=${l.EmployeeId} FOR UPDATE`,
    sql`UPDATE "LeaveRequests" SET "Status"=${decision},"Decision"=${reason},"ReviewedById"=${adminId},"ReviewedAtUtc"=now()
 WHERE "Id"=${id} AND "Status"=0 AND (${decision}=2 OR ${cap}::numeric IS NULL OR
 "Units"+(SELECT CASE WHEN count(*)=count("Units") THEN coalesce(sum("Units"),0) ELSE NULL END FROM "LeaveRequests" WHERE "Status"=1 AND "EmployeeId"=${l.EmployeeId} AND "Type"=${l.Type} AND ("LeaveName"=${name} OR "LeaveName" IS NULL))<=${cap}::numeric)
 RETURNING "Id"`,
  ]);
  if (!rows.length)
    throw AppError.conflict('Already reviewed, units unknown or insufficient balance.');
  notifyLeave(l.EmployeeId, LEAVE_STATUSES[decision], id);
  return toLeave(await findLeave(id));
}
export async function cancel(id: number, employee: number) {
  const rows =
    await db()`UPDATE "LeaveRequests" SET "Status"=3 WHERE "Id"=${id} AND "EmployeeId"=${employee} AND "Status" IN (0,1) RETURNING "Id"`;
  if (!rows.length) throw AppError.conflict('Cannot cancel this request.');
}
