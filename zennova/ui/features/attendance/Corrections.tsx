'use client';
import { usePrefs } from '@/ui/components/Preferences';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, apiErrorMessage } from '../../lib/apiClient';
import { Button, Card, Input } from '../../components/ui';
import { yangonToday } from '@/lib/time';
type Item = {
  id: number;
  day: string;
  state: string;
  decision: string;
  name: string;
  reason: string;
};
export function Corrections({ select }: { select?: (v: string) => void }) {
  const { t } = usePrefs();
  const cache = useQueryClient();
  const q = useQuery({
    queryKey: ['corrections'],
    queryFn: () => apiClient.get<Item[]>('/api/corrections').then((r) => r.data),
  });
  const save = useMutation({
    mutationFn: (body: object) =>
      apiClient.request({ url: '/api/corrections', method: select ? 'PATCH' : 'POST', data: body }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['corrections'] }),
  });
  return (
    <Card className="mt-4 text-sm">
      <details open={!!select && !!q.data?.length}>
        <summary className="min-h-11 cursor-pointer font-bold">
          {t('Correction requests')} ({q.data?.length ?? 0})
        </summary>
        {!select && (
          <form
            className="mb-3 flex flex-wrap items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate(Object.fromEntries(new FormData(e.currentTarget)));
            }}
          >
            <Input type="date" label="Work date" required max={yangonToday()} name="day" />
            <Input label="Requested change and reason" required name="reason" />
            <Button disabled={save.isPending}>{t('Request correction')}</Button>
          </form>
        )}
        {(q.error || save.error) && <p role="alert">{t(apiErrorMessage(q.error || save.error))}</p>}
        {q.data?.map((r) => (
          <div className="border-t border-slate-100 py-3" key={r.id}>
            {r.name} · {r.day} · {r.reason} · {t(r.state)} {r.decision}
            {select && (
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    select(r.day);
                    window.scrollTo(0, 0);
                  }}
                >
                  {t('Open day')}{' '}
                </Button>
                {[true, false].map((approve) => (
                  <Button
                    key={String(approve)}
                    disabled={save.isPending}
                    onClick={() => {
                      const reason = prompt(t('Decision reason'));
                      if (reason) save.mutate({ id: r.id, approve, reason });
                    }}
                  >
                    {t(approve ? 'Approve after correction' : 'Reject')}
                  </Button>
                ))}
              </div>
            )}
          </div>
        ))}
      </details>
    </Card>
  );
}
