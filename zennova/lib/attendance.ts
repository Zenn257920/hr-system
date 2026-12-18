import { db } from './db';
import { ATTENDANCE_STATUSES, enumValue } from './enums';
import { AppError } from './errors';
import { toAttendance } from './mappers';
import { validateQrToken } from './qr';
import { addDays, monthRange, zone, isDateOnly, yangonToday } from './time';
import { policy, scheduleFields } from './policy';
import { calculate, scheduled, windowFor, shiftDate, type Schedule } from './schedule';
import type { AttendanceRecord } from '../ui/types';

const DUPLICATE_GUARD_MINUTES = 2;

const RECORD_WITH_EMPLOYEE = `
  SELECT a.*,a."UpdatedAtUtc"::text AS "Revision",a."WorkDate"::text AS "DayKey", e."FullName" AS "EmployeeName", d."Name" AS "DepartmentName"
  FROM "AttendanceRecords" a
  JOIN "Employees" e ON e."Id" = a."EmployeeId"
  LEFT JOIN "Departments" d ON d."Id" = e."DepartmentId"`;

async function findRecord(id: number) {
  const rows = await db().query(`${RECORD_WITH_EMPLOYEE} WHERE a."Id" = $1`, [id]);
  if (!rows[0]) throw AppError.notFound('Attendance record');
  return rows[0];
}

async function workDay(
  employeeId: number,
  e: Schedule,
  p: Awaited<ReturnType<typeof policy>>,
  now: Date,
) {
  const today = shiftDate(e, p, now);
  const yesterday = addDays(yangonToday(now), -1);
  if (
    e.start &&
    e.finish &&
    e.finish <= e.start &&
    today !== yesterday &&
    now.getTime() < windowFor(e, today, p).begin
  ) {
    const [open] =
      await db()`SELECT 1 FROM "AttendanceRecords" WHERE "EmployeeId"=${employeeId} AND "WorkDate"=${yesterday} AND "CheckInUtc" IS NOT NULL AND "CheckOutUtc" IS NULL`;
    if (open) return yesterday;
  }
  return today;
}
export async function currentAttendance(id: number) {
  const [e] = await db().query('SELECT ' + scheduleFields + ' WHERE e."Id"=$2', [zone, id]);
  const day = await workDay(id, e as Schedule, await policy(), new Date());
  return (await getRange(day, day, id))[0] ?? null;
}
export async function scan(employeeId: number, token: string, lat?: unknown, lng?: unknown) {
  const sql = db();
  const qr = validateQrToken(token);
  const p = await policy();
  if (p.gps) {
    if (
      typeof lat !== 'number' ||
      typeof lng !== 'number' ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180 ||
      !p.offices.some((o) => {
        const rad = Math.PI / 180;
        const a =
          Math.sin(((o.lat - lat) * rad) / 2) ** 2 +
          Math.cos(lat * rad) * Math.cos(o.lat * rad) * Math.sin(((o.lng - lng) * rad) / 2) ** 2;
        return 12742000 * Math.asin(Math.sqrt(a)) <= o.radius;
      })
    )
      throw AppError.badRequest(
        'Office location required. Enable location at the office or request a correction.',
      );
  }
  const [employee] = await sql.query(
    'SELECT ' + scheduleFields + ' WHERE e."Id"=$2 AND e."IsActive"',
    [zone, employeeId],
  );
  if (!employee) throw AppError.forbidden();
  const e = employee as Schedule;
  const now = new Date();
  const today = await workDay(employeeId, e, p, now);
  const [leave] =
    await sql`SELECT "Half" FROM "LeaveRequests" WHERE "EmployeeId"=${employeeId} AND "Status"=1 AND ${today}::date BETWEEN "StartDate" AND "EndDate"`;
  const records = await sql`
    SELECT * FROM "AttendanceRecords"
    WHERE "EmployeeId" = ${employeeId} AND "WorkDate" = ${today}::date`;
  const record = records[0];

  const [, used] = await sql.transaction([
    sql`DELETE FROM hr_qr_use WHERE expires<=now()`,
    sql`INSERT INTO hr_qr_use(employee,nonce,expires) SELECT ${employeeId},${qr.nonce}::uuid,${qr.expires}::timestamptz WHERE ${qr.expires}::timestamptz>now() ON CONFLICT DO NOTHING RETURNING employee`,
  ]);
  if (!used.length) throw AppError.conflict('QR already used or expired. Scan a fresh code.');
  if (!record) {
    if (!scheduled(e, today, p) || (leave && !leave.Half))
      throw AppError.conflict('No scheduled work today. Contact HR for an adjustment.');
    const status =
      e.start &&
      Math.floor(now.getTime() / 60000) * 60000 > windowFor(e, today, p, leave?.Half).deadline
        ? 1
        : 0;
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

  if (!checkIn) throw AppError.conflict('Please request an attendance correction.');
  const changed = await sql`
    UPDATE "AttendanceRecords"
    SET "CheckOutUtc" = ${now.toISOString()}::timestamptz,
        "UpdatedAtUtc" = ${now.toISOString()}::timestamptz
    WHERE "Id" = ${record.Id} AND "CheckOutUtc" IS NULL AND "CheckInUtc"<=${now.toISOString()}::timestamptz-interval '2 minutes' RETURNING "Id"`;
  if (!changed.length) throw AppError.conflict('Attendance already updated.');
  return {
    action: 'CheckOut',
    message: 'Checked out. See you tomorrow!',
    record: toAttendance(await findRecord(record.Id as number)),
  };
}

export async function getRange(
  from: string,
  to: string,
  id: number | null = null,
  now = new Date(),
) {
  if (!isDateOnly(from) || !isDateOnly(to) || to < from || to > addDays(from, 365))
    throw AppError.badRequest('Choose a valid range of up to 366 days.');
  const sql = db();
  const [p, employees, records, leaves] = await Promise.all([
    policy(),
    sql.query(
      'SELECT ' +
        scheduleFields +
        ' WHERE ($2::int IS NULL AND e."Role"=1 OR e."Id"=$2) ORDER BY e."FullName"',
      [zone, id],
    ),
    sql.query(
      RECORD_WITH_EMPLOYEE +
        ' WHERE a."WorkDate" BETWEEN $1 AND $2 AND ($3::int IS NULL OR a."EmployeeId"=$3)',
      [from, to, id],
    ),
    sql`SELECT "EmployeeId","StartDate"::text AS first,"EndDate"::text AS last,"Half" FROM "LeaveRequests" WHERE "Status"=1 AND "StartDate"<=${to} AND "EndDate">=${from} AND (${id}::int IS NULL OR "EmployeeId"=${id})`,
  ]);
  const punches = new Map(
    records.map(toAttendance).map((r) => [r.employeeId + ':' + r.workDate, r]),
  );
  const approved = new Map<string, string>();
  for (const l of leaves)
    for (
      let date = l.first < from ? from : l.first;
      date <= to && date <= l.last;
      date = addDays(date, 1)
    )
      approved.set(l.EmployeeId + ':' + date, l.Half || 'Full');
  const results: AttendanceRecord[] = [];
  const localToday = yangonToday(now);
  for (let date = from; date <= to; date = addDays(date, 1)) {
    for (const employee of employees) {
      const key = employee.Id + ':' + date;
      const record = punches.get(key);
      if (!employee.IsActive && !record && (!employee.ended || date >= localToday)) continue;
      const r = calculate(
        employee as Schedule,
        p,
        record ?? {
          id: 0,
          employeeId: employee.Id,
          employeeName: employee.FullName,
          departmentName: employee.DepartmentName,
          workDate: date,
          checkInUtc: null,
          checkOutUtc: null,
          status: 'Absent',
          workedHours: null,
        },
        approved.get(key),
        now,
      );
      if (r) results.push(r);
    }
  }
  return results;
}
export async function getForDate(date: string, statusName?: string | null) {
  if (statusName && enumValue(ATTENDANCE_STATUSES, statusName) === undefined)
    throw AppError.badRequest('Invalid status.');
  return (await getRange(date, date)).filter((r) => !statusName || r.status === statusName);
}
export async function getMine(id: number, month: string | null) {
  const { from, to } = monthRange(month);
  return (await getRange(from, addDays(to, -1), id)).reverse();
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
  if (
    record.DayKey > yangonToday() ||
    (input.checkInUtc && Date.parse(input.checkInUtc) > Date.now()) ||
    (input.checkOutUtc && Date.parse(input.checkOutUtc) > Date.now())
  )
    throw AppError.badRequest('Cannot adjust future attendance.');

  const checkIn = input.checkInUtc ?? (record.CheckInUtc as string | null);
  const checkOut = input.checkOutUtc ?? (record.CheckOutUtc as string | null);
  let status = record.Status as number;
  if (input.status !== undefined && input.status !== null) {
    const parsed = enumValue(ATTENDANCE_STATUSES, input.status);
    if (parsed === undefined || parsed > 3) throw AppError.badRequest('Status is not valid.');
    status = parsed;
  }
  if (input.checkInUtc && yangonToday(new Date(input.checkInUtc)) !== record.DayKey)
    throw AppError.badRequest('Check-in must be on the work date.');
  if (checkOut && !checkIn) throw AppError.badRequest('Check-in required.');
  if (checkIn && checkOut && new Date(checkOut) < new Date(checkIn)) {
    throw AppError.badRequest('Check-out cannot be earlier than check-in.');
  }

  const newValue = describe({
    Status: status,
    CheckInUtc: checkIn,
    CheckOutUtc: checkOut,
  });

  const changed = await sql`WITH corrected AS(
      UPDATE "AttendanceRecords" SET
        "CheckInUtc" = ${checkIn ? new Date(checkIn).toISOString() : null}::timestamptz,
        "CheckOutUtc" = ${checkOut ? new Date(checkOut).toISOString() : null}::timestamptz,
        "Status" = ${status},
        "UpdatedAtUtc" = now()
      WHERE "Id" = ${recordId} AND "UpdatedAtUtc" IS NOT DISTINCT FROM ${record.Revision}::timestamptz
 RETURNING "Id")
      INSERT INTO "AuditLogs"
        ("AdminId", "AttendanceRecordId", "Action", "OldValue", "NewValue", "Reason", "CreatedAtUtc")
      SELECT ${adminId}, "Id", 'CorrectAttendance', ${oldValue}, ${newValue},
              ${input.reason.trim()}, now() FROM corrected RETURNING "AttendanceRecordId"`;
  if (!changed.length) throw AppError.conflict('Record changed. Reload before adjusting.');

  return toAttendance(await findRecord(recordId));
}
