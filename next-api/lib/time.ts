/**
 * All attendance rules are evaluated in Asia/Yangon time, while timestamps
 * are stored in UTC. Yangon is a fixed UTC+06:30 offset (no DST), so plain
 * offset arithmetic is exact — mirrors HrApi/Common/YangonTime.cs.
 */
const YANGON_OFFSET_MS = 6.5 * 60 * 60 * 1000;

export function yangonNow(): Date {
  return new Date(Date.now() + YANGON_OFFSET_MS);
}

/** Today's date in Yangon as yyyy-MM-dd. */
export function yangonToday(): string {
  return yangonNow().toISOString().slice(0, 10);
}

/** Current Yangon wall-clock time as minutes since midnight. */
export function yangonMinutesNow(): number {
  const now = yangonNow();
  return now.getUTCHours() * 60 + now.getUTCMinutes();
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
