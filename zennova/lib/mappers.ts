import { ATTENDANCE_STATUSES, LEAVE_STATUSES, LEAVE_TYPES, ROLES, enumName } from './enums';

/**
 * Row -> DTO mapping in exactly one place (mirrors HrApi/Services/Mappers.cs).
 * Rows come from Postgres with quoted PascalCase columns; DTOs are camelCase.
 * Dates may arrive as Date objects or strings depending on the column type.
 */
type Row = Record<string, unknown>;

function iso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return value instanceof Date ? value.toISOString() : new Date(String(value)).toISOString();
}

function dateOnly(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

export function toCurrentUser(e: Row) {
  return {
    id: e.Id as number,
    fullName: e.FullName as string,
    email: e.Email as string,
    role: enumName(ROLES, e.Role as number),
    position: e.Position as string,
    departmentName: (e.DepartmentName as string | null) ?? null,
    isTeamLeader: e.is_team_leader === true,
    joined: e.Joined ? dateOnly(e.Joined) : ((e.joined as string | undefined) ?? null),
  };
}

export function toEmployee(e: Row) {
  return {
    ...toCurrentUser(e),
    joined: e.joined,
    ended: e.ended,
    departmentId: (e.DepartmentId as number | null) ?? null,
    shiftId: (e.ShiftId as number | null) ?? null,
    shiftName: (e.ShiftName as string | null) ?? null,
    isActive: e.IsActive as boolean,
  };
}

export function toAttendance(a: Row) {
  const checkIn = iso(a.CheckInUtc);
  const checkOut = iso(a.CheckOutUtc);
  return {
    id: a.Id as number,
    employeeId: a.EmployeeId as number,
    employeeName: (a.EmployeeName as string) ?? '',
    departmentName: (a.DepartmentName as string | null) ?? null,
    workDate: dateOnly(a.DayKey ?? a.WorkDate),
    checkInUtc: checkIn,
    checkOutUtc: checkOut,
    status: enumName(ATTENDANCE_STATUSES, a.Status as number),
    workedHours:
      checkIn && checkOut
        ? Math.round(((Date.parse(checkOut) - Date.parse(checkIn)) / 3_600_000) * 100) / 100
        : null,
  };
}

export function toLeave(l: Row) {
  return {
    id: l.Id as number,
    employeeId: l.EmployeeId as number,
    employeeName: (l.EmployeeName as string) ?? '',
    startDate: dateOnly(l.FirstDay ?? l.StartDate),
    endDate: dateOnly(l.LastDay ?? l.EndDate),
    type: l.LeaveName ?? enumName(LEAVE_TYPES, l.Type as number),
    half: l.Half,
    units: l.Units == null ? null : Number(l.Units),
    decision: l.Decision,
    reason: l.Reason as string,
    status: enumName(LEAVE_STATUSES, l.Status as number),
    createdAtUtc: iso(l.CreatedAtUtc) as string,
  };
}

export function toDepartment(d: Row) {
  return { id: d.Id as number, name: d.Name as string };
}

export function toShift(s: Row) {
  return {
    id: s.Id as number,
    name: s.Name as string,
    startTime: String(s.StartTime).slice(0, 5),
    endTime: String(s.EndTime).slice(0, 5),
    days: s.Days,
    cutoff: s.CutoffMinutes,
    graceMinutes: s.GraceMinutes as number,
  };
}
