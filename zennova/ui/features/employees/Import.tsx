'use client';
import { usePrefs } from '@/ui/components/Preferences';
import { useState } from 'react';
import { Button, Input, Modal } from '../../components/ui';
import { Table } from '../../components/ui/Table';
import { apiErrorMessage } from '../../lib/apiClient';
import { employeesApi } from './api';
import { isDateOnly } from '@/lib/time';
import { useMutation, useQueryClient } from '@tanstack/react-query';
export function Import() {
  const { t } = usePrefs();
  const [open, toggle] = useState(false),
    [rows, set] = useState<string[][]>([]),
    [error, fail] = useState('');
  const cache = useQueryClient();
  async function preview(file?: File) {
    set([]);
    fail('');
    if (!file || file.size > 100000 || !file.name.toLowerCase().endsWith('.csv'))
      return fail('Choose a CSV file under 100 KB.');
    const [header, ...lines] = (await file.text()).trim().split(/\r?\n/);
    if (header !== 'Name,Email,Position,Joined' || !lines.length || lines.length > 50)
      return fail('Check the header and include 1–50 employees.');
    const parsed = lines.map((l) => l.split(',').map((v) => v.trim()));
    const seen = new Set<string>();
    for (const [i, row] of parsed.entries()) {
      const [name, email, position, date] = row;
      if (
        row.length !== 4 ||
        row.some((s) => s.includes('"')) ||
        !name ||
        name.length > 120 ||
        !/^\S+@\S+\.\S+$/.test(email) ||
        seen.has(email.toLowerCase()) ||
        position.length > 120 ||
        !isDateOnly(date)
      )
        return fail(t('Invalid or duplicate entry at line') + ' ' + (i + 2));
      seen.add(email.toLowerCase());
    }
    set(parsed);
  }
  const save = useMutation({
    mutationFn: async () => {
      for (const [fullName, email, position, joined] of rows) {
        await employeesApi.create({
          fullName,
          email,
          position,
          joined,
          tempPassword: crypto.randomUUID(),
          role: 'Employee',
          shiftId: null,
          departmentId: null,
        });
        set((old) => old.slice(1));
      }
    },
    onSettled: () => cache.invalidateQueries({ queryKey: ['employees'] }),
    onSuccess: () => toggle(false),
  });
  return (
    <>
      <Button variant="ghost" onClick={() => toggle(true)}>
        {t('Import CSV')}{' '}
      </Button>
      {open && (
        <Modal title={t('Import employees')} onClose={() => !save.isPending && toggle(false)}>
          <p className="mb-4 text-sm">
            {t(
              'Use the header Name,Email,Position,Joined with simple comma-separated values and ISO dates. Set up password recovery first. Each account receives an unknown random password. Employees must request a reset.',
            )}{' '}
          </p>
          <Input
            label="CSV file"
            type="file"
            accept=".csv"
            disabled={save.isPending}
            onChange={(e) => preview(e.target.files?.[0])}
          />
          {error && <p role="alert">{t(error)}</p>}
          {save.error && (
            <p role="alert">
              {t('Stopped at first unsaved row.')} {t(apiErrorMessage(save.error))}
            </p>
          )}
          <Table sheet={[['Name', 'Email', 'Position', 'Joined'], ...rows]} />
          <Button disabled={!rows.length || save.isPending} onClick={() => save.mutate()}>
            {t('Create')} {rows.length} {t('accounts')}{' '}
          </Button>
        </Modal>
      )}
    </>
  );
}
