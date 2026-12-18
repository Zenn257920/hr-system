import { getRange } from './attendance';
import { db } from './db';
import { policy } from './policy';
import { yangonToday, addDays, monthRange } from './time';
import type { AttendanceRecord } from '../ui/types';
export function totals(rows: AttendanceRecord[]) {
  const count = (s: string) => rows.filter((r) => r.status === s).length;
  const present = count('Present'),
    late = count('Late'),
    absent = count('Absent'),
    onLeave = count('OnLeave'),
    waiting = count('NotCheckedIn');
  const expected = present + late + absent + waiting;
  return {
    present,
    late,
    absent,
    onLeave,
    waiting,
    attendanceRate: expected ? Math.round(((present + late) * 1000) / expected) / 10 : null,
  };
}
export async function getDashboardToday(view: string | null) {
  const today = yangonToday(),
    from = view === 'monthly' ? monthRange(null).from : addDays(today, view === '30' ? -29 : -6);
  const [range, p, [counts]] = await Promise.all([
    getRange(from, today),
    policy(),
    db()`SELECT (SELECT count(*)::int FROM "Employees" WHERE "IsActive" AND "Role"=1) AS total,(SELECT count(*)::int FROM "LeaveRequests" WHERE "Status"=0) AS pending`,
  ]);
  const rows = range.filter((r) => r.workDate === today);
  const days = [];
  for (let date = from; date <= today; date = addDays(date, 1))
    days.push({ date, ...totals(range.filter((r) => r.workDate === date)) });
  const departments = Array.from(new Set(rows.map((r) => r.departmentName))).map((name) => ({
    name,
    ...totals(rows.filter((r) => r.departmentName === name)),
  }));
  const events = rows
    .flatMap((r) =>
      [r.checkInUtc, r.checkOutUtc].flatMap((at, i) =>
        at ? [{ name: r.employeeName, at, action: i ? 'Out' : 'In' }] : [],
      ),
    )
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 8);
  return {
    date: today,
    days,
    departments,
    events,
    company: p.company,
    logo: p.logo,
    total: Number(counts.total),
    pending: Number(counts.pending),
    ...totals(rows),
    lateNames: rows.filter((r) => r.status === 'Late').map((r) => r.employeeName),
    holidays: Object.entries(p.holidays)
      .filter(([d]) => d >= today)
      .sort()
      .slice(0, 5),
  };
}
