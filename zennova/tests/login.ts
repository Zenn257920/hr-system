import { expect, type Page } from '@playwright/test';
import { decodeJwt } from 'jose';
export async function login(page: Page, employee = false) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(employee ? 'lin@example.test' : 'may@example.test');
  await page.locator('input[type=password]').fill('TestPassword!');
  const response = page.waitForResponse('**/api/auth/login');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const result = await response;
  expect(result.status(), await result.text()).toBe(200);
  const { token } = await result.json();
  const { exp, iat } = decodeJwt(token);
  expect(exp! - iat!).toBe(900);
  await expect(
    page.getByRole('heading', {
      name: employee ? /Hello, Lin/ : /Good (morning|afternoon|evening), May/,
    }),
  ).toBeVisible();
  return token;
}
