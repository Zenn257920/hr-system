import { zone, yangonToday } from '@/lib/time';

import { months } from './messages';
const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: zone,
});
const clock = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: zone,
});
const localClock = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: zone,
  hourCycle: 'h23',
});
// Some browsers lack the Myanmar ICU locale. Keep date-only values on their business day.
export const digits = (s: string) => s.replace(/\d/g, (d) => '၀၁၂၃၄၅၆၇၈၉'[Number(d)]);
export const formatTime = (utc: string | null, my = false) =>
  !utc ? '—' : my ? digits(localClock.format(new Date(utc))) : clock.format(new Date(utc));
export function formatDate(value: string, my = false) {
  if (!value) return '—';
  const [year, month, day] = value.split('-');
  if (my) return digits(Number(day) + ' ' + months[Number(month) - 1] + ' ' + year);
  return dateFormatter.format(new Date(value + 'T00:00:00+06:30'));
}
export const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

export const todayMonth = () => yangonToday().slice(0, 7);
