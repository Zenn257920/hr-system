'use client';
import { usePrefs } from '@/ui/components/Preferences';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, apiErrorMessage } from '../../lib/apiClient';
import { useAuth } from '../auth/AuthContext';
import { useEffect, useState, useRef } from 'react';
import type { LeaveRequest } from '../../types';
export function Notifications({ rows }: { rows?: LeaveRequest[] }) {
  const { t } = usePrefs();
  const { user } = useAuth(),
    cache = useQueryClient();
  const prefs = useQuery({
    queryKey: ['preferences', user?.id],
    queryFn: () =>
      apiClient
        .get<{ enabled: boolean; email: boolean; telegram: boolean }>('/api/preferences')
        .then((r) => r.data),
  });
  const save = useMutation({
    mutationFn: (key: 'email' | 'telegram') =>
      apiClient.put('/api/preferences', { ...prefs.data, [key]: !prefs.data?.[key] }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['preferences'] }),
  });
  const [notice, set] = useState<LeaveRequest[]>([]);
  const last = useRef(new Map<number, string>());
  useEffect(() => {
    if (!rows) return;
    const changed = rows.filter(
      (r) => last.current.has(r.id) && last.current.get(r.id) !== r.status,
    );
    if (changed.length) set(changed);
    last.current = new Map(rows.map((r) => [r.id, r.status]));
  }, [rows]);
  return (
    <div className="mb-4 text-sm">
      {!!notice.length && (
        <button
          role="status"
          className="mb-3 rounded-xl bg-blue-50 p-3 text-blue-700"
          onClick={() => set([])}
        >
          {t('Leave updated')} · {notice.map((r) => r.startDate + ' · ' + t(r.status)).join(', ')} ×
        </button>
      )}
      <details>
        <summary className="cursor-pointer py-2 font-semibold">
          {t('Notification preferences')}
        </summary>
        {prefs.data?.enabled
          ? (['email', 'telegram'] as const).map((k) => (
              <label key={k} className="mr-4">
                <input
                  type="checkbox"
                  disabled={save.isPending}
                  checked={prefs.data?.[k]}
                  onChange={() => save.mutate(k)}
                />{' '}
                {k === 'email' ? t('Email') : 'Telegram'}
              </label>
            ))
          : 'External delivery is disabled.'}
        {save.error && <p role="alert">{t(apiErrorMessage(save.error))}</p>}
      </details>
    </div>
  );
}
