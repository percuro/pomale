import { expect, test } from '@playwright/test';
import { copyValue, createHabit, openRow, uniqueName } from './helpers';

test('shortcut key checks off today and stops working after revoking', async ({ page, request, playwright, baseURL }) => {
  const name = uniqueName('Wasser');
  const habit = await createHabit(request, name);
  await page.goto('/habits');
  const panel = await openRow(page, name);
  await panel.getByRole('button', { name: /^Kurzbefehl/ }).click();
  await panel.getByRole('button', { name: 'Schlüssel anlegen' }).click();
  const header = copyValue(panel, 'Header Authorization');
  const authorization = (await header.textContent())!.trim();
  expect(authorization).toMatch(/^Bearer pm_/);
  await expect(copyValue(panel, 'URL')).toHaveText(
    `${baseURL}/api/v1/habits/${habit.id}/days/today`,
  );

  // The iOS shortcut sends neither cookies nor CSRF headers (a new context would inherit both from the config)
  const shortcut = await playwright.request.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
    extraHTTPHeaders: {},
  });
  const tap = () =>
    shortcut.put(`/api/v1/habits/${habit.id}/days/today`, {
      headers: { Authorization: authorization },
      data: { done: true },
    });
  const first = await tap();
  expect(first.status()).toBe(200);
  expect(await first.json()).toMatchObject({ result: 'done', habit_name: name });
  expect((await first.json()).message).toContain(name);
  expect((await (await tap()).json()).result).toBe('already_done');

  await panel.getByRole('button', { name: 'Fertig, Schlüssel ausblenden' }).click();
  await panel.getByRole('button', { name: /Schlüssel .* widerrufen/ }).click();
  await expect.poll(async () => (await tap()).status()).toBe(401);
  await shortcut.dispose();
});
