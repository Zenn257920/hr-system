import { test, expect } from '@playwright/test';
import { login } from './login';

test('project search, assignment, employee time entry and totals', async ({ page, browser }) => {
  test.setTimeout(120000);
  await login(page);
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/admin/projects');
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  await button('New project').click();
  await page.getByLabel('Project name').fill('Attendance QA');
  await button('Save changes').click();
  const project = page.getByRole('heading', { name: 'Attendance QA' });
  await expect(project).toBeVisible();
  await page.getByLabel('Search').fill('unrelated');
  await expect(project).toBeHidden();
  await page.getByLabel('Search').fill('QA');
  await expect(project).toBeVisible();
  await page.getByLabel('Status').selectOption('Archived');
  await expect(project).toBeHidden();
  await page.getByLabel('Status').selectOption('Active');
  await expect(project).toBeVisible();
  await page.goto('/admin/tasks');
  await button('Assign task').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Task name').fill('Review attendance');
  await dialog.getByLabel('Project').selectOption({ label: 'Attendance QA' });
  await dialog.getByLabel('Employee').selectOption({ label: 'Lin' });
  await dialog.getByLabel('Estimated hours').fill('2');
  await button('Save changes').click();
  await expect(page.getByText('Review attendance', { exact: true })).toBeVisible();
  const worker = await browser.newPage({ viewport: { width: 320, height: 800 } });
  try {
    await login(worker, true);
    await worker.goto('/my-tasks');
    await worker.getByRole('button', { name: 'Log hours' }).click();
    await worker.getByLabel('Hours', { exact: true }).fill('1.5');
    await worker.getByRole('button', { name: 'Save changes' }).click();
    await expect(worker.getByRole('dialog').getByText('1h 30m')).toBeVisible();
    await worker.keyboard.press('Escape');
    await worker.getByLabel(/Status.*Review attendance/).selectOption('Done');
    await expect(worker.getByLabel(/Status.*Review attendance/)).toHaveValue('Done');
    await worker.goto('/my-timesheet');
    await expect(worker.getByRole('heading', { name: 'Daily totals' })).toBeVisible();
    await expect(worker.getByText('1h 30m total')).toBeVisible();
    await worker.getByRole('button', { name: 'Previous' }).click();
    await expect(worker.getByText('No hours logged in this period.')).toBeVisible();
    await worker.getByRole('button', { name: 'Next' }).click();
    await expect(worker.getByText('1h 30m total')).toBeVisible();
  } finally {
    await worker.close();
  }
  await page.goto('/admin/projects');
  await expect(page.getByText(/1\/1 tasks done/)).toBeVisible();
});
