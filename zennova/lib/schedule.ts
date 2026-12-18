import { addDays, instant, timeToMinutes, yangonToday } from './time';
import type { AttendanceRecord } from '../ui/types';
export interface Policy {
  company: string;
  logo: string;
  days: number[];
  holidays: Record<string, string>;
  qrSeconds: number;
  offices: { name: string; lat: number; lng: number; radius: number }[];
  gps: boolean;
  allowances: Record<string, number | null>;
  cutoff: number | null;
}
export const defaults: Policy = {
  company: 'Zennova',
  logo: '',
  days: [1, 2, 3, 4, 5],
  holidays: {},
  qrSeconds: 30,
  offices: [],
  gps: false,
  allowances: { Annual: null, Sick: null, Casual: null, Unpaid: null },
  cutoff: null,
};
export interface Schedule {
  joined: string;
  ended: string | null;
  days: number[] | null;
  start: string | null;
  finish: string | null;
  grace: number | null;
  cutoff: number | null;
}
export function scheduled(e: Schedule, date: string, p: Policy) {
  return (
    date >= e.joined &&
    (!e.ended || date <= e.ended) &&
    (e.days ?? p.days).includes(new Date(date + 'T00:00Z').getUTCDay()) &&
    !p.holidays[date]
  );
}
export function windowFor(e: Schedule, date: string, p: Policy, half?: string) {
  let start = timeToMinutes(e.start || '00:00'),
    end = timeToMinutes(e.finish || '00:00');
  if (end <= start) end += 1440;
  const middle = Math.floor((start + end) / 2);
  if (half === 'AM') start = middle;
  if (half === 'PM') end = middle;
  const begin = instant(date, start),
    finish = instant(date, end);
  return {
    begin,
    finish,
    deadline: begin + (e.grace ?? 0) * 60000,
    cutoff: Math.min(finish, begin + (e.cutoff ?? p.cutoff ?? end - start) * 60000),
  };
}
export function shiftDate(e: Schedule, p: Policy, now: Date) {
  const date = yangonToday(now),
    prev = addDays(date, -1);
  const prior = windowFor(e, prev, p);
  return e.start && e.finish && e.finish <= e.start && now.getTime() <= prior.finish ? prev : date;
}
export function calculate(
  e: Schedule,
  p: Policy,
  row: AttendanceRecord,
  leave: string | undefined,
  now: Date,
): AttendanceRecord | null {
  const date = row.workDate;
  const active = scheduled(e, date, p);
  if (!active && !row.checkInUtc) return null;
  const { finish, cutoff } = windowFor(e, date, p, leave);
  const out = row.checkOutUtc ? Date.parse(row.checkOutUtc) : 0;
  const status =
    date > yangonToday(now)
      ? 'Upcoming'
      : leave === 'Full' && !row.checkInUtc
        ? 'OnLeave'
        : row.status === 'Absent' && now.getTime() <= cutoff
          ? 'NotCheckedIn'
          : row.status;
  return {
    ...row,
    status,
    half: leave === 'Full' ? undefined : leave,
    missing: !!row.checkInUtc && !out && now.getTime() > finish,
    earlyMinutes: out && e.finish ? Math.max(0, Math.floor((finish - out) / 60000)) : 0,
    overtimeMinutes:
      out && e.finish && row.checkInUtc
        ? Math.max(0, Math.floor((out - Math.max(finish, Date.parse(row.checkInUtc))) / 60000))
        : 0,
  };
}
