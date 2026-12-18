import { test, expect, type Page } from '@playwright/test';
import { decodeJwt } from 'jose';
async function login(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill('may@example.test');
  await page.locator('input[type=password]').fill('TestPassword!');
  const response = page.waitForResponse('**/api/auth/login');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const result = await response;
  expect(result.status(), await result.text()).toBe(200);
  const { token } = await result.json();
  const { exp, iat } = decodeJwt(token);
  expect(exp! - iat!).toBe(900);
  await expect(page.getByText('Hello, May')).toBeVisible();
  return token;
}
test('chart, mobile navigation and reports', async ({ page }) => {
  await login(page);
  const bar = page.locator('[data-bar="1"]').first();
  await expect(bar).toBeVisible();
  await expect(page.getByText('Lin', { exact: true })).toBeVisible();
  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    if ([375, 1440].includes(width))
      await page.screenshot({ path: 'tests/screens/dashboard-' + width + '.png', fullPage: true });
  }
  await page.getByRole('link', { name: 'Reports', exact: true }).click();
  await expect(page.getByText('Lin', { exact: true }).first()).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'CSV', exact: true }).click();
  const file = await download;
  const csv = await (await import('node:fs/promises')).readFile(await file.path(), 'utf8');
  const cells = await page.locator('tbody tr').first().locator('td').allTextContents();
  expect(csv).toContain(cells.map((c) => '"' + c + '"').join(','));
});
test('scheduled refresh, missed deadline, deduplication, failure', async ({ page }) => {
  await page.clock.install();
  const token = await login(page);
  const expiry = decodeJwt(token).exp! * 1000;
  let calls = 0;
  await page.route('**/api/auth/refresh', async (route) => {
    calls++;
    if (calls === 3) return route.fulfill({ status: 401, json: {} });
    const response = await route.fetch();
    const data = await response.json();
    const parts = data.token.split('.');
    const claims = { ...decodeJwt(data.token), exp: expiry / 1000 + calls * 900 };
    parts[1] = Buffer.from(JSON.stringify(claims)).toString('base64url');
    await route.fulfill({ json: { ...data, token: parts.join('.') } });
  });
  await page.route('**/api/dashboard/**', (r) => r.fulfill({ status: 503, json: {} }));
  await page.clock.fastForward(expiry - 62000 - (await page.evaluate(() => Date.now())));
  expect(calls).toBe(0);
  const firstRefresh = page.waitForResponse('**/api/auth/refresh');
  await page.clock.fastForward(3000);
  await expect.poll(() => calls).toBe(1);
  await firstRefresh;
  const secondRefresh = page.waitForResponse('**/api/auth/refresh');
  await page.clock.setSystemTime(expiry + 901000);
  await page.evaluate(() => {
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => calls).toBe(2);
  await secondRefresh;
  await page.clock.setSystemTime(expiry + 1801000);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByText('Session expired. Please sign in again.')).toBeVisible();
  expect(calls).toBe(3);
});
test('role checks and concurrent scans', async ({ page, request }) => {
  const token = await login(page);
  const admin = { Authorization: 'Bearer ' + token };
  const auth = await request.post('/api/auth/login', {
    headers: { Origin: 'http://127.0.0.1:4173', 'X-HR-Session': '1' },
    data: { email: 'min@example.test', password: 'TestPassword!' },
  });
  const headers = { Authorization: 'Bearer ' + (await auth.json()).token };
  expect((await request.get('/api/employees', { headers })).status()).toBe(403);
  const qr = await request.get('/api/qr/current', { headers: admin });
  const data = await qr.json();
  const other = await (await request.get('/api/qr/current', { headers: admin })).json();
  const scans = await Promise.all(
    [data, other].map((payload) =>
      request.post('/api/attendance/scan', { headers, data: payload }),
    ),
  );
  expect((await request.post('/api/attendance/scan', { headers, data })).status()).toBe(409);
  expect(scans.map((s) => s.status()).sort()).toEqual([200, 409]);
});

test('session restore, fallback, logout and revocation', async ({ page }) => {
  const token = await login(page);
  let count = 0,
    attempts = 0;
  page.on('request', (r) => {
    if (r.url().endsWith('/auth/refresh')) count++;
  });
  await page.reload();
  await expect(page.getByText('Hello, May')).toBeVisible();
  expect(count).toBe(1);
  await page.route('**/api/attendance?**', (r) =>
    ++attempts === 1 ? r.fulfill({ status: 401, json: {} }) : r.continue(),
  );
  await page.getByRole('link', { name: 'Attendance', exact: true }).click();
  await expect(page.getByText('Lin', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Attendance', exact: true })).toBeVisible();
  await expect.poll(() => attempts).toBe(2);
  expect(count).toBe(2);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL('**/login');
  expect(
    (
      await page.request.get('/api/auth/me', { headers: { Authorization: 'Bearer ' + token } })
    ).status(),
  ).toBe(401);
});
test('leave approval, balance, cancellation and matching date range', async ({ page, request }) => {
  const admin = { Authorization: 'Bearer ' + (await login(page)) };
  const auth = await request.post('/api/auth/login', {
    headers: { Origin: 'http://127.0.0.1:4173', 'X-HR-Session': '1' },
    data: { email: 'lin@example.test', password: 'TestPassword!' },
  });
  const headers = { Authorization: 'Bearer ' + (await auth.json()).token };
  const settings = await request.get('/api/settings', { headers: admin });
  const { policy } = await settings.json();
  policy.allowances.Annual = 0.5;
  expect((await request.put('/api/settings', { headers: admin, data: policy })).ok()).toBe(true);
  const date = (offset: number) =>
    new Date(Date.now() + offset * 86400000 + 23400000).toISOString().slice(0, 10);
  async function submit(day: string) {
    return request.post('/api/leave', {
      headers,
      data: { startDate: day, endDate: day, type: 'Annual', half: 'AM' },
    });
  }
  const first = await submit(date(1));
  expect(first.status(), await first.text()).toBe(201);
  const id = (await first.json()).id;
  expect((await submit(date(1))).status()).toBe(409);
  const approve = (n: number) =>
    request.patch('/api/leave/' + n + '/approve', { headers: admin, data: { reason: 'Reviewed' } });
  expect((await approve(id)).status()).toBe(200);
  const next = (await (await submit(date(2))).json()).id;
  expect((await approve(next)).status()).toBe(409);
  expect((await request.post('/api/leave/cancel?id=' + id, { headers })).status()).toBe(204);
  expect((await approve(next)).status()).toBe(200);
  const daily = await request.get('/api/attendance?date=' + date(0), { headers: admin });
  const monthly = await request.get(
    '/api/attendance?from=' + date(0).slice(0, 7) + '-01&to=' + date(0),
    { headers: admin },
  );
  expect(
    (await monthly.json()).filter((r: { workDate: string }) => r.workDate === date(0)),
  ).toEqual(await daily.json());
});

test('requests queue behind one refresh and logout cannot resurrect a session', async ({
  page,
}) => {
  await page.clock.install();
  const token = await login(page);
  let release!: () => void;
  const gate = new Promise<void>((r) => {
    release = r;
  });
  let refreshes = 0,
    api = 0;
  await page.route('**/api/auth/refresh', async (route) => {
    refreshes++;
    const response = await route.fetch();
    await gate;
    const data = await response.json();
    const parts = data.token.split('.');
    parts[1] = Buffer.from(
      JSON.stringify({ ...decodeJwt(data.token), exp: decodeJwt(token).exp! + 900 }),
    ).toString('base64url');
    await route.fulfill({ json: { ...data, token: parts.join('.') } });
  });
  await page.route('**/api/attendance?**', async (route) => {
    api++;
    await route.fulfill({ json: [] });
  });
  await page.route('**/api/corrections', async (route) => {
    api++;
    await route.fulfill({ json: [] });
  });
  await page.clock.setSystemTime(decodeJwt(token).exp! * 1000 - 50000);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect.poll(() => refreshes).toBe(1);
  await page.getByRole('link', { name: 'Attendance', exact: true }).click();
  await expect(page.getByText('Correction requests', { exact: false })).toBeVisible();
  expect(api).toBe(0);
  release();
  await expect.poll(() => api).toBe(2);
  expect(refreshes).toBe(1);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL('**/login');
  await page.clock.fastForward(1900000);
  expect(refreshes).toBe(1);
});
test('generic recovery request and single use reset', async ({ request }) => {
  const post = (data: object) => request.post('/api/auth/recovery', { data });
  for (const email of ['min@example.test', 'unknown@example.test'])
    expect((await post({ email })).status()).toBe(204);
  const body = { token: 'a'.repeat(64), newPassword: 'Replacement-secret-123' };
  expect((await post({ ...body, token: 'f'.repeat(64) })).status()).toBe(400);
  expect((await post(body)).status()).toBe(204);
  expect((await post(body)).status()).toBe(400);
  const auth = await request.post('/api/auth/login', {
    headers: { Origin: 'http://127.0.0.1:4173', 'X-HR-Session': '1' },
    data: { email: 'min@example.test', password: body.newPassword },
  });
  expect(auth.status()).toBe(200);
});

test('corrections, settings, mobile screens and logout during refresh', async ({
  page,
  request,
}) => {
  const token = await login(page);
  const headers = { Authorization: 'Bearer ' + token };
  const shift = await request.put('/api/settings', {
    headers,
    data: {
      kind: 'shift',
      name: 'Evening',
      start: '21:00',
      end: '05:00',
      grace: 10,
      cutoff: 60,
      days: [1, 2, 3, 4, 5],
    },
  });
  expect(shift.status(), await shift.text()).toBe(200);
  const day = new Date(Date.now() - 86400000 + 23400000).toISOString().slice(0, 10);
  const manual = await request.post('/api/attendance/manual', {
    headers,
    data: {
      workDate: day,
      employeeId: 3,
      status: 'Present',
      checkInUtc: day + 'T03:00:00Z',
      reason: 'Time log reviewed',
    },
  });
  expect(manual.status(), await manual.text()).toBe(200);
  const update = await request.patch('/api/attendance/' + (await manual.json()).id, {
    headers,
    data: { checkOutUtc: day + 'T11:00:00Z', reason: 'Time log reviewed' },
  });
  expect(update.status(), await update.text()).toBe(200);
  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const link of ['Employees', 'Attendance', 'Reports', 'Settings']) {
      await page
        .getByRole('navigation', { name: 'Main' })
        .getByRole('link', { name: link, exact: true })
        .click();
      await expect(page.getByRole('heading', { name: link, exact: true })).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        link + ' ' + width,
      ).toBe(true);
    }
  }
  await page.clock.install();
  let release!: () => void;
  const gate = new Promise<void>((r) => {
    release = r;
  });
  await page.route('**/api/auth/refresh', async (route) => {
    const response = await route.fetch();
    await gate;
    await route.fulfill({ response });
  });
  const pending = page.waitForRequest('**/api/auth/refresh');
  await page.clock.setSystemTime(decodeJwt(token).exp! * 1000 - 1000);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await pending;
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL('**/login');
  const done = page.waitForResponse('**/api/auth/refresh');
  release();
  await done;
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('hr-session'))).toBeNull();
});
