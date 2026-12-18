import { db } from './db';
import { ATTENDANCE_STATUSES, enumValue, type AttendanceStatus } from './enums';
import { AppError } from './errors';
import { toAttendance } from './mappers';
import { validateQrToken } from './qr';
import { monthRange, timeToMinutes, yangonMinutesNow, yangonToday } from './time';

const DUPLICATE_GUARD_MINUTES = 2;

const RECORD_WITH_EMPLOYEE = `
  SELECT a.*, e."FullName" AS "EmployeeName", d."Name" AS "DepartmentName"
  FROM "AttendanceRecords" a
  JOIN "Employees" e ON e."Id" = a."EmployeeId"
  LEFT JOIN "Departments" d ON d."Id" = e."DepartmentId"`;

async function findRecord(id: number) {
  const rows = await db().query(`${RECORD_WITH_EMPLOYEE} WHERE a."Id" = $1`, [id]);
  if (!rows[0]) throw AppError.notFound('Attendance record');
  return rows[0];
}

export async function scan(employeeId: number, token: string) {
  validateQrToken(token);
  const sql = db();

  const employees = await sql`
    SELECT e.*, d."Name" AS "DepartmentName",
           s."StartTime"::text AS "ShiftStart", s."GraceMinutes" AS "ShiftGrace"
    FROM "Employees" e
    LEFT JOIN "Departments" d ON d."Id" = e."DepartmentId"
    LEFT JOIN "Shifts" s ON s."Id" = e."ShiftId"
    WHERE e."Id" = ${employeeId}`;
  const employee = employees[0];
  if (!employee) throw AppError.notFound('Account');
  if (!employee.IsActive) throw AppError.unauthorized('This account is deactivated.');

  const now = new Date();
  const today = yangonToday();
  const records = await sql`
    SELECT * FROM "AttendanceRecords"
    WHERE "EmployeeId" = ${employeeId} AND "WorkDate" = ${today}::date`;
  const record = records[0];

  if (!record) {
    const status = evaluateCheckIn(employee.ShiftStart, employee.ShiftGrace);
    let inserted;
    try {
      inserted = await sql`
        INSERT INTO "AttendanceRecords"
          ("EmployeeId", "WorkDate", "CheckInUtc", "CheckOutUtc", "Status", "UpdatedAtUtc")
        VALUES (${employeeId}, ${today}::date, ${now.toISOString()}::timestamptz,
                NULL, ${status}, ${now.toISOString()}::timestamptz)
        RETURNING "Id"`;
    } catch (error) {
      if ((error as { code?: string }).code === '23505') {
        throw AppError.conflict('You just checked in. Please wait a moment before scanning again.');
      }
      throw error;
    }
    const row = await findRecord(inserted[0].Id as number);
    return {
      action: 'CheckIn',
      message:
        status === 1
          ? 'Checked in. You are marked Late today.'
          : 'Checked in on time. Have a good day!',
      record: toAttendance(row),
    };
  }

  if (record.CheckOutUtc) {
    throw AppError.conflict('You have already checked in and out today.');
  }

  // Guard against an accidental double-scan at the door turning into
  // an instant check-out.
  const checkIn = record.CheckInUtc ? new Date(record.CheckInUtc as string) : null;
  if (checkIn && now.getTime() - checkIn.getTime() < DUPLICATE_GUARD_MINUTES * 60_000) {
    throw AppError.conflict('You just checked in. Please wait a moment before scanning again.');
  }

  await sql`
    UPDATE "AttendanceRecords"
    SET "CheckOutUtc" = ${now.toISOString()}::timestamptz,
        "UpdatedAtUtc" = ${now.toISOString()}::timestamptz
    WHERE "Id" = ${record.Id}`;
  return {
    action: 'CheckOut',
    message: 'Checked out. See you tomorrow!',
    record: toAttendance(await findRecord(record.Id as number)),
  };
}

function evaluateCheckIn(shiftStart: unknown, grace: unknown): number {
  if (!shiftStart) return 0; // Present
  const deadline = timeToMinutes(String(shiftStart)) + Number(grace ?? 0);
  return yangonMinutesNow() <= deadline ? 0 : 1; // Present : Late
}

/**
 * Everyone active appears, even without a record: no record = Absent
 * (or OnLeave when an approved leave covers the date).
 */
export async function getForDate(date: string, statusName?: string | null) {
  const sql = db();
  const [employees, records, onLeave] = await Promise.all([
    sql`
      SELECT e."Id", e."FullName", d."Name" AS "DepartmentName"
      FROM "Employees" e
      LEFT JOIN "Departments" d ON d."Id" = e."DepartmentId"
      WHERE e."IsActive" = true AND e."Role" = 1
      ORDER BY e."FullName"`,
    sql.query(`${RECORD_WITH_EMPLOYEE} WHERE a."WorkDate" = $1::date`, [date]),
    sql`
      SELECT "EmployeeId" FROM "LeaveRequests"
      WHERE "Status" = 1 AND "StartDate" <= ${date}::date AND "EndDate" >= ${date}::date`,
  ]);

  const byEmployee = new Map(records.map((r) => [r.EmployeeId as number, r]));
  const onLeaveIds = new Set(onLeave.map((r) => r.EmployeeId as number));

  let rows = employees.map((employee) => {
    const record = byEmployee.get(employee.Id as number);
    if (record) return toAttendance(record);
    return {
      id: 0,
      employeeId: employee.Id as number,
      employeeName: employee.FullName as string,
      departmentName: (employee.DepartmentName as string | null) ?? null,
      workDate: date,
      checkInUtc: null,
      checkOutUtc: null,
      status: (onLeaveIds.has(employee.Id as number) ? 'OnLeave' : 'Absent') as AttendanceStatus,
      workedHours: null,
    };
  });

  if (statusName) {
    if (enumValue(ATTENDANCE_STATUSES, statusName) === undefined) {
      throw AppError.badRequest('Status is not valid.');
    }
    rows = rows.filter((r) => r.status === statusName);
  }
  return rows;
}

export async function getMine(employeeId: number, month: string | null) {
  const { from, to } = monthRange(month);
  const rows = await db().query(
    `${RECORD_WITH_EMPLOYEE}
     WHERE a."EmployeeId" = $1 AND a."WorkDate" >= $2::date AND a."WorkDate" < $3::date
     ORDER BY a."WorkDate" DESC`,
    [employeeId, from, to],
  );
  return rows.map(toAttendance);
}

function describe(r: Record<string, unknown>): string {
  const fmt = (v: unknown) =>
    v ? new Date(v as string).toISOString().replace('Z', '+00:00') : '-';
  const status = ATTENDANCE_STATUSES[r.Status as number] ?? r.Status;
  return `Status=${status}, CheckIn=${fmt(r.CheckInUtc)}, CheckOut=${fmt(r.CheckOutUtc)}`;
}

export async function correct(
  adminId: number,
  recordId: number,
  input: { checkInUtc?: string; checkOutUtc?: string; status?: unknown; reason: string },
) {
  const sql = db();
  const record = await findRecord(recordId);
  const oldValue = describe(record);

  const checkIn = input.checkInUtc ?? (record.CheckInUtc as string | null);
  const checkOut = input.checkOutUtc ?? (record.CheckOutUtc as string | null);
  let status = record.Status as number;
  if (input.status !== undefined && input.status !== null) {
    const parsed = enumValue(ATTENDANCE_STATUSES, input.status);
    if (parsed === undefined) throw AppError.badRequest('Status is not valid.');
    status = parsed;
  }
  if (checkIn && checkOut && new Date(checkOut) < new Date(checkIn)) {
    throw AppError.badRequest('Check-out cannot be earlier than check-in.');
  }

  const newValue = describe({
    Status: status,
    CheckInUtc: checkIn,
    CheckOutUtc: checkOut,
  });

  await sql.transaction([
    sql`
      UPDATE "AttendanceRecords" SET
        "CheckInUtc" = ${checkIn ? new Date(checkIn).toISOString() : null}::timestamptz,
        "CheckOutUtc" = ${checkOut ? new Date(checkOut).toISOString() : null}::timestamptz,
        "Status" = ${status},
        "UpdatedAtUtc" = now()
      WHERE "Id" = ${recordId}`,
    sql`
      INSERT INTO "AuditLogs"
        ("AdminId", "AttendanceRecordId", "Action", "OldValue", "NewValue", "Reason", "CreatedAtUtc")
      VALUES (${adminId}, ${recordId}, 'CorrectAttendance', ${oldValue}, ${newValue},
              ${input.reason.trim()}, now())`,
  ]);

  return toAttendance(await findRecord(recordId));
}
