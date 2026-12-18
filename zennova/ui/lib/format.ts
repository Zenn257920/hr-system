import { zone, yangonToday } from '@/lib/time';

const timeFormatter = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: zone,
});
const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: zone,
});

export const formatTime = (utc: string | null) => (utc ? timeFormatter.format(new Date(utc)) : '—');

export const formatDate = (value: string) =>
  dateFormatter.format(new Date(`${value}T00:00:00+06:30`));

export const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

export const todayMonth = () => yangonToday().slice(0, 7);
