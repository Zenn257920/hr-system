'use client';
import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, apiErrorMessage } from '../lib/apiClient';
import type { Policy } from '@/lib/schedule';
import { LEAVE_TYPES } from '@/lib/enums';
import { zone } from '@/lib/time';
import { Button, Card, Input, Select, PageHeader, Spinner, EmptyState } from '../components/ui';
import { usePrefs } from '../components/Preferences';
import { employeesApi } from './employees/api';

type History = Record<string, unknown>[];
const fetchSettings = () =>
  apiClient
    .get<{ policy: Policy; logs: History; audit: History }>('/api/settings')
    .then((r) => r.data);
const categories = [
  'General',
  'Attendance',
  'Leave',
  'QR and location',
  'Schedule',
  'Audit',
] as const;
const hash = (s: string) => '#settings-' + s.toLowerCase().replaceAll(' ', '-');
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const minutes = (s: string) => (s === '' ? null : Number(s));
function draft(p: Policy) {
  return {
    General: { company: p.company, logo: p.logo },
    Attendance: {
      days: [...p.days].sort(),
      cutoff: String(p.cutoff ?? ''),
      holidays: Object.entries(p.holidays),
    },
    Leave: {
      allowances: Object.entries(p.allowances)
        .sort(
          ([x], [y]) =>
            Number(LEAVE_TYPES.some((k) => k === y)) - Number(LEAVE_TYPES.some((k) => k === x)),
        )
        .map(([k, v]) => [k, String(v ?? '')]),
    },
    'QR and location': {
      gps: p.gps,
      qrSeconds: String(p.qrSeconds),
      offices: p.offices.map((o) => [o.name, String(o.lat), String(o.lng), String(o.radius)]),
    },
  };
}
function shiftDraft(s?: Awaited<ReturnType<typeof employeesApi.shifts>>[number]) {
  return {
    name: s?.name ?? '',
    start: s?.startTime?.slice(0, 5) ?? '',
    end: s?.endTime?.slice(0, 5) ?? '',
    grace: String(s?.graceMinutes ?? 0),
    cutoff: String(s?.cutoff ?? ''),
    days: [...(s?.days ?? [])].sort(),
  };
}
export function Settings() {
  const q = useQuery({ queryKey: ['settings'], queryFn: fetchSettings });
  const { t } = usePrefs();
  if (!q.data?.policy)
    return q.error ? <p role="alert">{t(apiErrorMessage(q.error))}</p> : <Spinner />;
  return <Editor initial={q.data.policy} history={[...q.data.audit, ...q.data.logs]} />;
}
function Editor({ initial, history }: { initial: Policy; history: History }) {
  const { t, my } = usePrefs();
  const cache = useQueryClient();
  const shifts = useQuery({ queryKey: ['shifts'], queryFn: employeesApi.shifts });
  const [category, select] = useState<(typeof categories)[number]>('General');
  const [base, setBase] = useState(() => draft(initial));
  const [form, setForm] = useState(base);
  const [id, choose] = useState(0);
  const [original, setOriginal] = useState(() => shiftDraft());
  const [shift, setShift] = useState(original);
  const [notice, tell] = useState('');
  const [loc, setLoc] = useState('');
  const dirty = (c: typeof category) =>
    c === 'Audit' ? false : c === 'Schedule' ? !same(original, shift) : !same(base[c], form[c]);
  const changed = categories.some(dirty);
  const warning = t('Discard unsaved changes?');
  useEffect(() => {
    const sync = () => {
      select(categories.find((c) => hash(c) === location.hash) ?? 'General');
      tell('');
    };
    sync();
    addEventListener('hashchange', sync);
    return () => removeEventListener('hashchange', sync);
  }, []);
  useEffect(() => {
    if (!changed) return;
    const unload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    const leave = (e: MouseEvent) => {
      const a = (e.target as Element).closest('a');
      if (a && a.pathname !== location.pathname && !e.ctrlKey && !e.metaKey && !confirm(warning)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    addEventListener('beforeunload', unload);
    document.addEventListener('click', leave, true);
    return () => {
      removeEventListener('beforeunload', unload);
      document.removeEventListener('click', leave, true);
    };
  }, [changed, warning]);
  const { General: g, Attendance: a, Leave: l, 'QR and location': qr } = form;
  useEffect(() => {
    if (notice !== 'Saved') return;
    const timer = setTimeout(() => tell(''), 3500);
    return () => clearTimeout(timer);
  }, [notice]);
  const save = useMutation({
    mutationFn: async (c: typeof category) => {
      if (c === 'Audit') return;
      if (c === 'Schedule') {
        await apiClient.put('/api/settings', {
          ...shift,
          kind: 'shift',
          id: id || null,
          days: shift.days.length ? shift.days : null,
          grace: Number(shift.grace),
          cutoff: minutes(shift.cutoff),
        });
        return;
      }
      const next =
        c === 'General'
          ? g
          : c === 'Attendance'
            ? { ...a, cutoff: minutes(a.cutoff), holidays: Object.fromEntries(a.holidays) }
            : c === 'Leave'
              ? {
                  allowances: Object.fromEntries(
                    l.allowances.map(([name, n]) => [name.trim(), minutes(n)]),
                  ),
                }
              : {
                  ...qr,
                  qrSeconds: Number(qr.qrSeconds),
                  offices: qr.offices.map(([name, lat, lng, radius]) => ({
                    name,
                    lat: Number(lat),
                    lng: Number(lng),
                    radius: Number(radius),
                  })),
                };
      // The endpoint replaces the complete policy. Only overlay edited fields.
      const { policy } = await fetchSettings();
      const latest = draft(policy);
      for (const [key, value] of Object.entries(next)) {
        const field = (v: typeof form) => (v[c] as Record<string, unknown>)[key];
        if (same(field(form), field(base))) continue;
        if (!same(field(latest), field(base))) throw new Error('conflict');
        Object.assign(policy, { [key]: value });
      }
      await apiClient.put('/api/settings', policy);
      return draft(policy);
    },
    onSuccess: (updated, c) => {
      if (updated) {
        setBase((old) => ({ ...old, [c]: updated[c as keyof typeof updated] }));
        setForm((old) => ({ ...old, [c]: updated[c as keyof typeof updated] }));
      } else {
        const saved = id ? shift : shiftDraft();
        setOriginal(saved);
        setShift(saved);
      }
      tell('Saved');
      cache.invalidateQueries();
    },
    onError: (e) =>
      tell(
        e.message === 'conflict'
          ? 'Settings changed elsewhere. Reload before saving.'
          : apiErrorMessage(e),
      ),
  });
  function fillLocation() {
    if (!navigator.geolocation) return setLoc('Location unavailable. Enter coordinates manually.');
    setLoc('Getting location…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const row = [t('Office'), coords.latitude.toFixed(6), coords.longitude.toFixed(6), '200'];
        setForm((old) => {
          const q = old['QR and location'];
          // GPS passes when ANY office is in range, so appending would leave
          // an old/test location valid forever: replace the existing office.
          // A single row is that office whatever its name; with several rows
          // only the one named "Office" is replaced, others are kept.
          const isOffice = (o: string[]) =>
            ['office', 'ရုံးအမည်'].includes(o[0].trim().toLowerCase());
          let offices: string[][];
          if (q.offices.length <= 1) offices = [row];
          else if (q.offices.some(isOffice)) {
            let replaced = false;
            offices = q.offices.flatMap((o) => {
              if (!isOffice(o)) return [o];
              if (replaced) return []; // collapse duplicates from earlier fills
              replaced = true;
              return [row];
            });
          } else offices = [...q.offices, row];
          return same(offices, q.offices)
            ? old
            : { ...old, 'QR and location': { ...q, offices } };
        });
        setLoc(
          'Check the coordinates and radius before saving.' +
            ' ±' +
            Math.round(coords.accuracy) +
            'm',
        );
      },
      () => setLoc('Location unavailable. Enter coordinates manually.'),
      { timeout: 10000, enableHighAccuracy: true },
    );
  }
  function days(selected: number[], change: (v: number[]) => void) {
    return (
      <fieldset>
        <legend>{t('Working days')}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {Array.from({ length: 7 }, (_, i) => {
            const active = selected.includes(i);
            return (
              <Button
                key={i}
                type="button"
                variant={active ? 'primary' : 'ghost'}
                aria-pressed={active}
                onClick={() =>
                  change(active ? selected.filter((d) => d !== i) : [...selected, i].sort())
                }
              >
                {my
                  ? t(['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][i])
                  : new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: zone }).format(
                      Date.UTC(2024, 0, 7 + i),
                    )}
              </Button>
            );
          })}
        </div>
      </fieldset>
    );
  }
  function rows(
    values: string[][],
    change: (v: string[][]) => void,
    add: string,
    fields: {
      label: string;
      type?: string;
      min?: number;
      max?: number;
      step?: number | string;
      required?: boolean;
    }[],
  ) {
    return (
      <div className="space-y-3">
        {values.map((row, i) => {
          const fixed =
            category === 'Leave' &&
            LEAVE_TYPES.some((k) => k === row[0]) &&
            base.Leave.allowances[i]?.[0] === row[0];
          return (
            <div key={i} className="grid items-end gap-3 rounded-xl bg-slate-50 p-3 lg:grid-cols-2">
              {fields.map((field, j) => (
                <Input
                  key={j}
                  required
                  maxLength={100}
                  {...field}
                  readOnly={fixed && j === 0}
                  value={fixed && j === 0 ? t(row[j]) : row[j]}
                  onChange={(e) =>
                    change(
                      values.map((r, k) =>
                        k !== i ? r : r.map((v, n) => (n === j ? e.target.value : v)),
                      ),
                    )
                  }
                />
              ))}
              {!fixed && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    confirm(t('Remove this row?')) && change(values.filter((_, k) => k !== i))
                  }
                >
                  {t('Remove')}
                </Button>
              )}
            </div>
          );
        })}
        <Button
          type="button"
          variant="ghost"
          onClick={() => change([...values, fields.map(() => '')])}
        >
          {t(add)}
        </Button>
      </div>
    );
  }
  const cutoff = { type: 'number', min: 0, max: 1440 };
  return (
    <>
      <PageHeader title="Settings" subtitle={zone} />
      <div
        data-unsaved={changed}
        className="grid items-start gap-4 text-sm lg:grid-cols-[13rem_minmax(0,1fr)]"
      >
        <nav
          aria-label={t('Settings categories')}
          className="sticky top-20 hidden space-y-1 lg:block"
        >
          {categories.map((c) => (
            <a
              key={c}
              href={hash(c)}
              aria-current={c === category ? 'page' : undefined}
              className="block min-h-11 rounded-xl px-4 py-3 font-semibold hover:bg-slate-100 aria-[current=page]:bg-primary aria-[current=page]:text-white"
            >
              {t(c)}
              {dirty(c) && ' •'}
            </a>
          ))}
        </nav>
        <div className="lg:hidden">
          <Select
            label="Settings categories"
            value={category}
            onChange={(e) => (location.hash = hash(e.target.value))}
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {t(c)}
                {dirty(c) && ' •'}
              </option>
            ))}
          </Select>
        </div>
        <Card>
          <h2 className="mb-4 text-lg">{t(category)}</h2>
          {category === 'Audit' ? (
            history.length ? (
              history.map((r, i) => (
                <details key={i} className="border-b border-slate-100 py-3">
                  <summary>
                    {t(String(r.kind ?? r.Action))} ·{' '}
                    {new Date(String(r.created ?? r.CreatedAtUtc)).toLocaleString(
                      my ? 'my' : 'en-GB',
                      { timeZone: zone },
                    )}
                  </summary>
                  <pre className="whitespace-pre-wrap text-xs">{JSON.stringify(r, null, 2)}</pre>
                </details>
              ))
            ) : (
              <EmptyState message="No changes recorded." />
            )
          ) : (
            <form
              key={category}
              onInput={() => tell('')}
              onClick={(e) => {
                if ((e.target as Element).closest('button[type=button]')) tell('');
              }}
              onSubmit={(e) => {
                e.preventDefault();
                if (save.isPending || !dirty(category)) return;
                const items =
                  category === 'Leave' ? l.allowances : category === 'Attendance' ? a.holidays : [];
                if (new Set(items.map((r) => r[0].trim())).size !== items.length)
                  return tell('Duplicate date or leave type.');
                if (category === 'Attendance' && !a.days.length)
                  return tell('Select at least one working day.');
                if (category === 'QR and location' && qr.gps && !qr.offices.length)
                  return tell('Add an office first.');
                save.mutate(category);
              }}
            >
              <fieldset disabled={save.isPending} className="min-w-0 space-y-4">
                {category === 'General' && (
                  <>
                    <Input
                      label="Company"
                      required
                      maxLength={100}
                      value={g.company}
                      onChange={(e) =>
                        setForm({ ...form, General: { ...g, company: e.target.value } })
                      }
                    />
                    <Input
                      label="Local logo path"
                      placeholder="/logo.png"
                      value={g.logo}
                      onChange={(e) =>
                        setForm({ ...form, General: { ...g, logo: e.target.value } })
                      }
                    />
                  </>
                )}
                {category === 'Attendance' && (
                  <>
                    {days(a.days, (days) => setForm({ ...form, Attendance: { ...a, days } }))}
                    <Input
                      label="Absence cutoff · minutes after start (blank for shift end)"
                      {...cutoff}
                      value={a.cutoff}
                      onChange={(e) =>
                        setForm({ ...form, Attendance: { ...a, cutoff: e.target.value } })
                      }
                    />
                    <h3>{t('Holidays')}</h3>
                    {rows(
                      a.holidays,
                      (holidays) =>
                        setForm({
                          ...form,
                          Attendance: { ...a, holidays: holidays as [string, string][] },
                        }),
                      'Add holiday',
                      [{ label: 'Date', type: 'date' }, { label: 'Holiday name' }],
                    )}
                  </>
                )}
                {category === 'Leave' && (
                  <>
                    <p>{t('Leave the limit blank for unlimited days.')}</p>
                    {rows(
                      l.allowances,
                      (allowances) => setForm({ ...form, Leave: { allowances } }),
                      'Add leave type',
                      [
                        { label: 'Leave type' },
                        {
                          label: 'Day limit',
                          type: 'number',
                          min: 0,
                          max: 10000,
                          step: 0.5,
                          required: false,
                        },
                      ],
                    )}
                  </>
                )}
                {category === 'QR and location' && (
                  <>
                    <Input
                      label="QR lifetime in seconds"
                      type="number"
                      required
                      min={10}
                      max={90}
                      value={qr.qrSeconds}
                      onChange={(e) =>
                        setForm({ ...form, [category]: { ...qr, qrSeconds: e.target.value } })
                      }
                    />
                    <label className="block">
                      <input
                        type="checkbox"
                        checked={qr.gps}
                        onChange={(e) =>
                          setForm({ ...form, [category]: { ...qr, gps: e.target.checked } })
                        }
                      />{' '}
                      {t('Require office location')}
                    </label>
                    {rows(
                      qr.offices,
                      (offices) => setForm({ ...form, [category]: { ...qr, offices } }),
                      'Add office',
                      [
                        { label: 'Office' },
                        { label: 'Latitude', type: 'number', min: -90, max: 90, step: 'any' },
                        { label: 'Longitude', type: 'number', min: -180, max: 180, step: 'any' },
                        { label: 'Radius (m)', type: 'number', min: 1, max: 100000 },
                      ],
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={fillLocation}
                      disabled={loc === 'Getting location…'}
                    >
                      Use my current location
                    </Button>
                    <p role="status">
                      {t(loc.split(' ±')[0])}
                      {loc.includes(' ±') && ' ±' + loc.split(' ±')[1]}
                    </p>
                  </>
                )}
                {category === 'Schedule' && (
                  <>
                    {shifts.error && <p role="alert">{t(apiErrorMessage(shifts.error))}</p>}
                    <Select
                      label="Working schedule"
                      value={id}
                      onChange={(e) => {
                        if (dirty('Schedule') && !confirm(warning)) return;
                        const value = Number(e.target.value),
                          next = shiftDraft(shifts.data?.find((s) => s.id === value));
                        choose(value);
                        setShift(next);
                        setOriginal(next);
                      }}
                    >
                      <option value={0}>{t('New shift')}</option>
                      {shifts.data?.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </Select>
                    <Input
                      label="Shift name"
                      required
                      maxLength={80}
                      value={shift.name}
                      onChange={(e) => setShift({ ...shift, name: e.target.value })}
                    />
                    <div className="grid gap-3 sm:grid-cols-2">
                      {(['start', 'end'] as const).map((k) => (
                        <Input
                          key={k}
                          label={k === 'start' ? 'Start' : 'End'}
                          type="time"
                          required
                          value={shift[k]}
                          onChange={(e) => setShift({ ...shift, [k]: e.target.value })}
                        />
                      ))}
                      <Input
                        label="Grace minutes"
                        {...cutoff}
                        required
                        value={shift.grace}
                        onChange={(e) => setShift({ ...shift, grace: e.target.value })}
                      />
                      <Input
                        label="Cutoff minutes (blank to inherit)"
                        {...cutoff}
                        value={shift.cutoff}
                        onChange={(e) => setShift({ ...shift, cutoff: e.target.value })}
                      />
                    </div>
                    {days(shift.days, (days) => setShift({ ...shift, days }))}
                    <p>{t('Leave days empty to inherit company days.')}</p>
                  </>
                )}
              </fieldset>
              <div className="save-bar sticky bottom-0 mt-4 flex flex-wrap items-center gap-3 border-t border-slate-200 bg-white py-3">
                <Button
                  disabled={save.isPending || !dirty(category) || loc === 'Getting location…'}
                >
                  {save.isPending ? 'Saving…' : 'Save changes'}
                </Button>
                {notice && <p role={notice === 'Saved' ? 'status' : 'alert'}>{t(notice)}</p>}
              </div>
            </form>
          )}
        </Card>
      </div>
    </>
  );
}
