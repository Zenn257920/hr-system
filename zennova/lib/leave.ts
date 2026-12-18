import { db } from './db';
import { LEAVE_STATUSES, LEAVE_TYPES, enumValue } from './enums';
import { AppError } from './errors';
import { toLeave } from './mappers';

const WITH_EMPLOYEE = `
  SELECT l.*, e."FullName" AS "EmployeeName"
  FROM "LeaveRequests" l
  JOIN "Employees" e ON e."Id" = l."EmployeeId"`;

async function findLeave(id: number) {
  const rows = await db().query(`${WITH_EMPLOYEE} WHERE l."Id" = $1`, [id]);
  if (!rows[0]) throw AppError.notFound('Leave request');
  return rows[0];
}

export async function createLeave(
  employeeId: number,
  input: { startDate: string; endDate: string; type: unknown; reason: string },
) {
  if (input.endDate < input.startDate) {
    throw AppError.badRequest('End date cannot be earlier than start date.');
  }
  const type = input.type === undefined || input.type === null
    ? 0 // Annual (DTO default)
    : enumValue(LEAVE_TYPES, input.type);
  if (type === undefined) throw AppError.badRequest('Type is not valid.');

  const sql = db();
  const overlap = await sql`
    SELECT 1 FROM "LeaveRequests"
    WHERE "EmployeeId" = ${employeeId}
      AND "Status" <> 2
      AND "StartDate" <= ${input.endDate}::date
      AND "EndDate" >= ${input.startDate}::date`;
  if (overlap[0]) {
    throw AppError.conflict('You already have a leave request covering these dates.');
  }

  const rows = await sql`
    INSERT INTO "LeaveRequests"
      ("EmployeeId", "StartDate", "EndDate", "Type", "Reason", "Status", "CreatedAtUtc")
    VALUES (${employeeId}, ${input.startDate}::date, ${input.endDate}::date,
            ${type}, ${input.reason.trim()}, 0, now())
    RETURNING "Id"`;
  return toLeave(await findLeave(rows[0].Id as number));
}

export async function getMyLeave(employeeId: number) {
  const rows = await db().query(
    `${WITH_EMPLOYEE} WHERE l."EmployeeId" = $1 ORDER BY l."Id" DESC`,
    [employeeId],
  );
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

export async function reviewLeave(adminId: number, id: number, decision: 1 | 2) {
  const leave = await findLeave(id);
  if (leave.Status !== 0) {
    const past = LEAVE_STATUSES[leave.Status as number].toLowerCase();
    throw AppError.conflict(`This request was already ${past}.`);
  }
  await db()`
    UPDATE "LeaveRequests" SET
      "Status" = ${decision},
      "ReviewedById" = ${adminId},
      "ReviewedAtUtc" = now()
    WHERE "Id" = ${id}`;
  return toLeave(await findLeave(id));
}
