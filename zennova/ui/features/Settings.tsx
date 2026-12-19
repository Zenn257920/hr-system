'use client';
import { useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, apiErrorMessage } from '../lib/apiClient';
import type { Policy } from '@/lib/schedule';
import { zone } from '@/lib/time';
import { Button, Card, Input, Select, PageHeader, Spinner } from '../components/ui';
import { employeesApi } from './employees/api';
type History = Record<string, unknown>[];
export function Settings() {
  const cache = useQueryClient();
  const officesRef = useRef<HTMLTextAreaElement>(null);
  const [loc, setLoc] = useState('');
  const [id, choose] = useState(0);
  const shifts = useQuery({ queryKey: ['shifts'], queryFn: employeesApi.shifts });
  const shift = shifts.data?.find((s) => s.id === id);
  const q = useQuery({
    queryKey: ['settings'],
    queryFn: () =>
      apiClient
        .get<{ policy: Policy; logs: History; audit: History }>('/api/settings')
        .then((r) => r.data),
  });
  const save = useMutation({
    mutationFn: (body: unknown) => apiClient.put('/api/settings', body),
    onSuccess: () => cache.invalidateQueries(),
  });
  const p = q.data?.policy;
  if (!p) return q.error ? <p role="alert">{apiErrorMessage(q.error)}</p> : <Spinner />;
  function submit(e: React.FormEvent<HTMLFormElement>, isShift = false) {
    e.preventDefault();
    if (save.isPending) return;
    const form = new FormData(e.currentTarget);
    const get = (key: string) => String(form.get(key) ?? '');
    const days = form.getAll('days').map(Number);
    const cutoff = get('cutoff') === '' ? null : Number(get('cutoff'));
    if (isShift)
      return save.mutate({
        kind: 'shift',
        id: id || null,
        name: get('name'),
        grace: Number(get('grace')),
        start: get('start'),
        end: get('end'),
        days: days.length ? days : null,
        cutoff,
      });
    const lines = (key: string) =>
      get(key)
        .trim()
        .split(/\r?\n/)
        .filter(Boolean)
        .map((l) => l.split('|').map((v) => v.trim()));
    save.mutate({
      company: get('company'),
      logo: get('logo'),
      cutoff,
      days,
      qrSeconds: Number(get('seconds')),
      gps: form.has('gps'),
      holidays: Object.fromEntries(lines('holidays')),
      allowances: Object.fromEntries(
        lines('leave').map(([name, n]) => [name, n ? Number(n) : null]),
      ),
      offices: lines('offices').map(([name, lat, lng, radius]) => ({
        name,
        lat: Number(lat),
        lng: Number(lng),
        radius: Number(radius),
      })),
    });
  }
  const weekday = (selected: number[]) => (
    <fieldset>
      <legend>Working days</legend>
      <div className="flex flex-wrap">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((name, i) => (
          <label key={i} className="flex min-h-11 items-center gap-1 pr-3">
            <input name="days" value={i} defaultChecked={selected.includes(i)} type="checkbox" />
            {name}
          </label>
        ))}
      </div>
    </fieldset>
  );
  const area = (
    key: string,
    label: string,
    rows: unknown[][],
    ref?: React.RefObject<HTMLTextAreaElement | null>,
  ) => (
    <label className="block">
      {label}
      <textarea
        ref={ref}
        className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3"
        rows={4}
        name={key}
        defaultValue={rows.map((row) => row.join(' | ')).join('\n')}
      />
    </label>
  );
  // At the office, fill the coordinates from this device instead of typing
  // latitude/longitude by hand (a swapped pair would reject every scan).
  function fillLocation() {
    if (!navigator.geolocation)
      return setLoc('Location is not available on this device. Type the coordinates instead.');
    setLoc('Getting location…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const line = `Office | ${pos.coords.latitude.toFixed(6)} | ${pos.coords.longitude.toFixed(6)} | 200`;
        const box = officesRef.current;
        if (box) {
          const current = box.value.trim();
          box.value = current && !current.includes(line) ? `${current}\n${line}` : line;
        }
        setLoc(
          `Location filled (±${Math.round(pos.coords.accuracy)}m). Check the 200m radius, tick Require office location, then Save.`,
        );
      },
      () =>
        setLoc(
          'Location unavailable. Allow location permission, stand at the office, and try again.',
        ),
      { timeout: 10000, enableHighAccuracy: true },
    );
  }
  const button = (
    <>
      <Button disabled={save.isPending}>Save changes</Button>
      {save.error && <p role="alert">{apiErrorMessage(save.error)}</p>}
      {save.isSuccess && <p role="status">Saved</p>}
    </>
  );
  return (
    <>
      <PageHeader title="Settings" subtitle={'Business time · ' + zone} />
      <nav aria-label="Settings categories" className="mb-4 flex gap-2 overflow-x-auto pb-1 lg:sticky lg:top-20">
{['General','Attendance','Leave','QR and location','Schedule','Audit'].map(c=><a key={c} href={'#settings-'+c.toLowerCase().replaceAll(' ','-')} className="min-h-11 shrink-0 rounded-full bg-white px-4 py-2.5 text-sm font-semibold ring-1 ring-slate-200 hover:ring-blue-300">{c}</a>)}
</nav>
<div className="grid gap-4 text-sm md:grid-cols-2">
        <Card><h2 id="settings-general" className="mb-1 text-base font-semibold">General</h2><p className="mb-4 text-slate-500">Company, working days, holidays, leave and QR rules.</p>
          <form className="space-y-4" onSubmit={(e) => submit(e)}>
            <Input label="Company" name="company" required defaultValue={p.company} />
            <Input label="Local logo path" name="logo" defaultValue={p.logo} />
            {weekday(p.days)}
            <Input
              label="Absence cutoff · minutes after start (blank for shift end)"
              name="cutoff"
              type="number"
              defaultValue={p.cutoff ?? ''}
            />
            {area('holidays', 'Holidays · YYYY-MM-DD | name', Object.entries(p.holidays))}
            {area(
              'leave',
              'Leave type | total days (blank for uncapped)',
              Object.entries(p.allowances),
            )}
            <Input
              label="QR lifetime in seconds"
              name="seconds"
              min={10}
              max={90}
              type="number"
              defaultValue={p.qrSeconds}
            />
            {area(
              'offices',
              'Office | latitude | longitude | radius in metres',
              p.offices.map((o) => [o.name, o.lat, o.lng, o.radius]),
              officesRef,
            )}
            <div>
              <button
                type="button"
                onClick={fillLocation}
                className="min-h-11 rounded-xl bg-white px-4 py-2.5 font-semibold ring-1 ring-slate-200 hover:ring-blue-300"
              >
                📍 Use my current location
              </button>
              {loc && (
                <p role="status" className="mt-2 text-slate-500">
                  {loc}
                </p>
              )}
            </div>
            <label className="block">
              <input type="checkbox" name="gps" defaultChecked={p.gps} /> Require office location
            </label>
            {button}
          </form>
        </Card>
        <div className="space-y-4">
          <Card><h2 id="settings-schedule" className="mb-4 text-base font-semibold">Attendance schedule</h2>
            <Select
              label="Working schedule"
              value={id}
              onChange={(e) => choose(Number(e.target.value))}
            >
              <option value={0}>New shift</option>
              {shifts.data?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <form key={id} className="mt-4 space-y-4" onSubmit={(e) => submit(e, true)}>
              <Input label="Shift name" name="name" required defaultValue={shift?.name} />
              <Input
                label="Start"
                type="time"
                name="start"
                required
                defaultValue={shift?.startTime}
              />
              <Input label="End" type="time" name="end" required defaultValue={shift?.endTime} />
              <Input
                label="Grace minutes"
                type="number"
                required
                name="grace"
                defaultValue={shift?.graceMinutes ?? 0}
              />
              <Input
                label="Cutoff minutes (blank to inherit)"
                type="number"
                name="cutoff"
                defaultValue={shift?.cutoff ?? ''}
              />
              {weekday(shift?.days ?? [])}
              <p>Leave days empty to inherit company days.</p>
              {button}
            </form>
          </Card>
          <Card>
            <h2 id="settings-audit" className="text-base font-semibold">Audit history</h2>
            {[...(q.data?.audit ?? []), ...(q.data?.logs ?? [])].map((r, i) => (
              <details key={i} className="border-b border-slate-100 py-3">
                <summary>
                  {String(r.kind ?? r.Action)} · {String(r.created ?? r.CreatedAtUtc)}
                </summary>
                <pre className="whitespace-pre-wrap text-xs">{JSON.stringify(r, null, 2)}</pre>
              </details>
            ))}
          </Card>
        </div>
      </div>
    </>
  );
}
