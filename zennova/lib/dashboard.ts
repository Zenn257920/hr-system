import { getForDate } from './attendance';
import { db } from './db';
import { ATTENDANCE_STATUSES } from './enums';
import { addDays, yangonToday } from './time';

export async function getDashboardToday() {
  const today = yangonToday();
  const rows = await getForDate(today);

  const count = (list: typeof rows, status: string) =>
    list.filter((r) => r.status === status).length;
  const present = count(rows, 'Present');
  const late = count(rows, 'Late');
  const total = rows.length;
  const attendanceRate =
    total === 0 ? 0 : Math.round(((present + late) * 1000) / total) / 10;

  const last7Days = [];
  for (let offset = 6; offset >= 0; offset--) {
    const date = addDays(today, -offset);
    const dayRows = offset === 0 ? rows : await getForDate(date);
    last7Days.push({
      date,
      present: count(dayRows, 'Present'),
      late: count(dayRows, 'Late'),
      absent: count(dayRows, 'Absent'),
      onLeave: count(dayRows, 'OnLeave'),
    });
  }

  const recent = await db()`
    SELECT a."EmployeeId", e."FullName" AS "EmployeeName",
           d."Name" AS "DepartmentName", a."CheckInUtc", a."Status"
    FROM "AttendanceRecords" a
    JOIN "Employees" e ON e."Id" = a."EmployeeId"
    LEFT JOIN "Departments" d ON d."Id" = e."DepartmentId"
    WHERE a."WorkDate" = ${today}::date AND a."CheckInUtc" IS NOT NULL
    ORDER BY a."Id" DESC
    LIMIT 8`;

  return {
    date: today,
    totalEmployees: total,
    present,
    late,
    absent: count(rows, 'Absent'),
    onLeave: count(rows, 'OnLeave'),
    attendanceRate,
    last7Days,
    recentCheckIns: recent.map((a) => ({
      employeeId: a.EmployeeId as number,
      employeeName: (a.EmployeeName as string) ?? '',
      departmentName: (a.DepartmentName as string | null) ?? null,
      checkInUtc: new Date(a.CheckInUtc as string).toISOString(),
      status: ATTENDANCE_STATUSES[a.Status as number] ?? String(a.Status),
    })),
  };
}
