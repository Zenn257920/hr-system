import { test, expect, type Page } from '@playwright/test';
import { login } from './login';

test('settings history, drafts, isolated save and reload', async ({ page }) => {
  await login(page);
  await page.goto('/admin/settings#settings-leave');
  const heading = (name: string) => page.getByRole('heading', { name, exact: true });
  await expect(heading('Leave')).toBeVisible();
  const save = page.getByRole('button', { name: 'Save changes' });
  await expect(save).toBeDisabled();
  const limit = page.getByLabel('Day limit').first();
  await limit.fill('10.5');
  await page.getByRole('link', { name: 'General' }).click();
  const company = page.getByLabel('Company', { exact: true });
  const before = await company.inputValue();
  await company.fill(before + ' QA');
  await page.goBack();
  await expect(limit).toHaveValue('10.5');
  await page.goForward();
  await expect(company).toHaveValue(before + ' QA');
  const request = page.waitForRequest(
    (r) => r.method() === 'PUT' && r.url().endsWith('/api/settings'),
  );
  await save.click();
  expect(Object.values((await request).postDataJSON().allowances)).not.toContain(10.5);
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await expect(save).toBeDisabled();
  await company.fill(before);
  await save.click();
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 375, height: 850 });
  const select = page.getByLabel('Settings categories').filter({ visible: true });
  for (const name of ['Attendance', 'QR and location', 'Schedule', 'Audit', 'Leave']) {
    await select.selectOption({ value: name });
    await expect(heading(name)).toBeVisible();
  }
  await expect(limit).toHaveValue('10.5');
  await limit.fill('');
  await page.reload();
  await expect(heading('Leave')).toBeVisible();
  for (const width of [375, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    await page.setViewportSize({
      width,
      height: await page.evaluate(() => document.documentElement.scrollHeight),
    });
    await page.screenshot({
      path: 'tests/screens/after-settings-' + width + '.png',
      fullPage: true,
    });
  }
});

const sizes = [320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440, 1920];
async function measure(page: Page, route: string) {
  for (const width of sizes) {
    await page.setViewportSize({ width, height: 850 });
    const result = await page.evaluate(async () => {
      await document.fonts.ready;
      const nav = document.querySelector('nav.fixed>div');
      const issues = [];
      if (document.documentElement.scrollWidth > innerWidth) issues.push('page overflow');
      if (innerWidth < 768 && nav) {
        if (nav.children.length !== 5) issues.push('nav count');
        for (const el of nav.children) {
          const box = el.getBoundingClientRect();
          if (el.lastElementChild && el.lastElementChild.scrollWidth > box.width + 1)
            issues.push('nav text ' + el.textContent);
          if (
            box.left < 0 ||
            box.right > innerWidth ||
            box.width < 44 ||
            box.height < 44 ||
            el.scrollWidth > el.clientWidth + 1
          )
            issues.push('nav target ' + el.textContent);
        }
      }
      return issues;
    });
    expect.soft(result, route + ' ' + width).toEqual([]);
  }
}
for (const employee of [false, true])
  test('responsive ' + (employee ? 'employee' : 'admin'), async ({ page }) => {
    test.setTimeout(480000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    if (!employee) {
      await page.goto('/login');
      for (let i = 0; i < 4; i++) {
        await measure(page, 'login ' + i);
        await page
          .locator('main button[aria-label]')
          .nth(i % 2 ? 1 : 0)
          .click();
      }
    }
    await login(page, employee);
    const routes = employee
      ? ['/home', '/my-attendance', '/my-leave', '/my-tasks', '/my-timesheet']
      : [
          '/admin',
          '/admin/attendance',
          '/admin/employees',
          '/admin/leave',
          '/admin/projects',
          '/admin/tasks',
          '/admin/timesheet',
          '/admin/reports',
          '/admin/settings',
          '/admin/qr-screen',
        ];
    for (const route of routes) {
      await page.goto(route);
      if (route.endsWith('qr-screen')) {
        for (const language of ['en', 'my'])
          for (const theme of ['light', 'dark']) {
            await page.evaluate(
              ({ language, theme }) => {
                localStorage.language = language;
                localStorage.theme = theme;
              },
              { language, theme },
            );
            await page.reload();
            await page.getByRole('timer').waitFor();
            await page.locator('main svg[width="340"]').waitFor();
            await measure(page, route + language + theme);
          }
        continue;
      }
      await page.locator('main h1').waitFor();
      await page.locator('main .animate-spin').first().waitFor({ state: 'hidden' });
      for (let i = 0; i < 4; i++) {
        const state = await page.evaluate(
          () => document.documentElement.lang + document.documentElement.dataset.theme,
        );
        await measure(page, route + state);
        if (route === '/admin') {
          await page.setViewportSize({ width: 320, height: 800 });
          await page.locator('nav.fixed button').click();
          await expect(page.getByRole('dialog')).toBeVisible();
          await page.keyboard.press('Escape');
          await expect(page.getByRole('dialog')).toHaveCount(0);
          if (state === 'mydark') {
            await page.setViewportSize({
              width: 320,
              height: await page.evaluate(() => document.documentElement.scrollHeight),
            });
            await page.screenshot({
              path: 'tests/screens/after-dashboard-my-dark-320.png',
              fullPage: true,
            });
          }
        }
        const switches = page.locator('header.sticky button:visible');
        await switches.nth(i % 2 ? -1 : -2).click();
        await expect
          .poll(() =>
            page.evaluate(
              () => document.documentElement.lang + document.documentElement.dataset.theme,
            ),
          )
          .not.toBe(state);
      }
    }
    expect(errors).toEqual([]);
  });

test('dashboard filters, chart keyboard access and discard warning', async ({ page }) => {
  test.setTimeout(90000);
  await login(page);
  for (const status of ['Present', 'Late', 'Absent', 'OnLeave', 'NotCheckedIn']) {
    await page.locator('main a[href="/admin/attendance?status=' + status + '"]').click();
    await expect(
      page.getByRole('group', { name: 'Filter by status' }).locator('[aria-pressed=true]'),
    ).toHaveText(
      status === 'OnLeave' ? 'On Leave' : status === 'NotCheckedIn' ? 'Not Checked In' : status,
    );
    await page.goBack();
    await expect(page.locator('main [data-bar]').first()).toBeAttached();
  }
  await page.locator('main a[href="/admin/employees?active=1"]').click();
  await expect(page.getByLabel('Status')).toHaveValue('Active');
  await page.goBack();
  await page.locator('main a[href="/admin/employees?add=1"]').click();
  await expect(page.getByRole('dialog', { name: 'Add employee' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.goBack();
  await page.getByLabel('Period').selectOption('30');
  const points = page.locator('main button[aria-pressed]');
  await expect(points).toHaveCount(30);
  await points.first().focus();
  await expect(points.first()).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Tab');
  await expect(points.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/admin/settings#settings-attendance');
  await page.getByRole('button', { name: 'Add holiday' }).click();
  await page.getByLabel('Holiday name').fill('Office anniversary');
  page.once('dialog', (d) => d.dismiss());
  await page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name: 'Projects' })
    .click();
  await expect(page.getByLabel('Holiday name')).toHaveValue('Office anniversary');
  await page.getByRole('link', { name: 'QR and location' }).click();
  await page.getByRole('button', { name: 'Add office' }).click();
  await page.getByLabel('Latitude').fill('16.8');
  await page.goBack();
  await expect(page.getByLabel('Holiday name')).toHaveValue('Office anniversary');
  await page.goForward();
  await expect(page.getByLabel('Latitude')).toHaveValue('16.8');
  await page.locator('header.sticky button').last().click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'my');
  await expect(page.locator('main input[type=number]').nth(1)).toHaveValue('16.8');
});
