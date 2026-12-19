'use client';
import { usePrefs } from '@/ui/components/Preferences';
import { useState } from 'react';
import type { Sheet } from '../../lib/export';
import { Button, EmptyState } from './index';
export function Pagination({
  page,
  set,
  count,
}: {
  page: number;
  set: (p: number) => void;
  count: number;
}) {
  const { t } = usePrefs();
  return count > 1 ? (
    <div className="my-3 flex flex-wrap items-center justify-between gap-2 text-sm">
      <Button variant="ghost" disabled={!page} onClick={() => set(page - 1)}>
        {t('Previous')}{' '}
      </Button>
      {page + 1} / {count}
      <Button variant="ghost" disabled={page + 1 >= count} onClick={() => set(page + 1)}>
        {t('Next')}{' '}
      </Button>
    </div>
  ) : null;
}
export function Table({ sheet }: { sheet: Sheet }) {
  const { t } = usePrefs();
  const [index, set] = useState(0);
  const [header, ...rows] = sheet;
  const columns = header.map((c) => t(String(c)));
  const count = Math.ceil(rows.length / 25),
    page = Math.min(index, count - 1);
  if (!rows.length) return <EmptyState message={t('No matching records.')} />;
  return (
    <>
      <div className="overflow-auto">
        <table className="report w-full text-left text-sm">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i} className={Math.floor(i / 25) === page ? '' : 'offpage'}>
                {row.map((v, j) => (
                  <td key={j} data-label={columns[j]}>
                    {v ?? '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} set={set} count={count} />
    </>
  );
}
