export const zone = process.env.NEXT_PUBLIC_TIMEZONE || 'Asia/Yangon';
const clock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: zone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
export function localTime(now = new Date()) {
  return clock.format(now).replace(' ', 'T');
}
export function yangonToday(now = new Date()) {
  return localTime(now).slice(0, 10);
}
export function instant(date: string, minutes: number) {
  // Yangon has no modern DST transitions. Avoid multiple Intl conversions per report row.
  if (zone === 'Asia/Yangon' && date >= '1970-01-01')
    return Date.parse(date + 'T00:00Z') + (minutes - 390) * 60000;
  const wall = Date.parse(date + 'T00:00Z') + minutes * 60000;
  let utc = wall;
  for (let i = 0; i < 3; i++) {
    const delta = wall - Date.parse(localTime(new Date(utc)) + 'Z');
    if (!delta) break;
    utc += delta;
  }
  return utc;
}
/** "09:00:00" (Postgres time) -> minutes since midnight. */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Month range [from, to) for a yyyy-MM query value; invalid = current month. */
export function monthRange(month: string | null): { from: string; to: string } {
  let first = `${yangonToday().slice(0, 7)}-01`;
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    const parsed = new Date(`${month}-01T00:00:00Z`);
    if (!Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 7) === month) {
      first = `${month}-01`;
    }
  }
  const next = new Date(`${first}T00:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return { from: first, to: next.toISOString().slice(0, 10) };
}

export function isDateOnly(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(new Date(`${value}T00:00:00Z`).getTime()) &&
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value
  );
}
