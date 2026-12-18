'use client';
import { useState } from 'react';
import { monthRange, addDays } from '@/lib/time';
import { todayMonth } from '../../lib/format';
import { Input } from './index';
export function Calendar({
  summary,
  onSelect,
  month,
}: {
  summary: (day: string) => string;
  onSelect: (day: string) => void;
  month?: string;
}) {
  const [view, setView] = useState(todayMonth());
  const { from, to } = monthRange(month || view);
  const [selected, select] = useState('');
  const days = [];
  for (let d = from; d < to; d = addDays(d, 1)) days.push(d);
  return (
    <details className="mb-3 rounded-xl border border-slate-200 p-3 text-sm">
      <summary className="cursor-pointer py-2 font-semibold">Calendar</summary>
      {!month && (
        <Input
          type="month"
          label="View month"
          value={view}
          onChange={(e) => setView(e.target.value)}
        />
      )}
      <div className="mt-3 grid grid-cols-7 gap-0.5 text-center">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
          <span key={d}>{d}</span>
        ))}
        {days.map((day, i) => {
          const info = summary(day);
          return (
            <button
              key={day}
              type="button"
              style={i ? {} : { gridColumnStart: new Date(day + 'T00:00Z').getUTCDay() + 1 }}
              title={info}
              aria-label={day + ' ' + info}
              onClick={() => {
                select(day);
                onSelect(day);
              }}
              className={
                'min-h-11 rounded-lg ' +
                (day === selected ? 'bg-primary text-white' : info ? 'bg-slate-100 font-bold' : '')
              }
            >
              {day.slice(8)}
              {info && <span className="mx-auto block h-1 w-1 rounded-full bg-emerald-500" />}
            </button>
          );
        })}
      </div>
      {selected && (
        <p role="status">
          {selected} · {summary(selected) || 'No records'}
        </p>
      )}
    </details>
  );
}
