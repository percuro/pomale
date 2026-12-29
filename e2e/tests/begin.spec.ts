import { expect, test } from '@playwright/test';
import { axeViolations, closeSheet, createHabit, newAccount, openRow, today, todayRow } from './helpers';

test('a new account begins with an example, and the form asks for a name and how often', async ({ browser, baseURL, request }) => {
  const { context, page } = await newAccount(browser, request, baseURL!);
  await page.goto('/today');
  await page.getByRole('link', { name: 'Mit einer anfangen' }).click();
  await expect(page.getByText('klein genug auch für einen schlechten Tag')).toBeVisible();
  expect(await axeViolations(page, 'no habits yet')).toEqual([]);

  const form = await openRow(page, 'Spazieren gehen');
  await expect(form.getByLabel('Name', { exact: true })).toHaveValue('Spazieren gehen');
  await expect(form.getByRole('radio', { name: '5-mal pro Woche' })).toBeChecked();
  await expect(form.getByLabel('Beginnt am')).toBeHidden();
  await form.getByRole('button', { name: 'Anlegen', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goto('/today');
  await expect(todayRow(page, 'Spazieren gehen')).toContainText('diese Woche');
  await context.close();
});

test('a limit counts what one wants less of, and is never open', async ({ browser, baseURL, request }) => {
  const { context, page } = await newAccount(browser, request, baseURL!);
  await page.goto('/habits');
  const form = await openRow(page, 'Kaffee');
  await expect(form.getByRole('radio', { name: 'Höchstens' })).toBeChecked();
  await form.getByRole('button', { name: 'Anlegen', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.goto('/today');
  const row = todayRow(page, 'Kaffee');
  await expect(row).toContainText('Höchstens 2 Tassen, bisher 0');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Bisher eingehalten');
  // Nothing to finish: only more, less and the sheet
  await expect(row.getByRole('button')).toHaveCount(3);
  const more = row.getByRole('button', { name: 'Kaffee: eins mehr' });
  for (const amount of [1, 2, 3]) {
    await more.click();
    await expect(row).toContainText(`bisher ${amount}`);
  }
  await expect(row).toContainText('Über der Grenze');
  expect(await axeViolations(page, 'a limit that was passed')).toEqual([]);
  await expect(row).not.toContainText('wartet');

  await page.goto('/week');
  await page.getByRole('button', { name: /^Kaffee, .*: 3, höchstens 2/ }).first().click();
  const amount = page.getByRole('dialog');
  await amount.getByRole('spinbutton').fill('1');
  await amount.getByRole('button', { name: 'Speichern' }).click();
  await expect(page.getByRole('button', { name: /^Kaffee, .*: 1, höchstens 2 Tassen, Bisher eingehalten|^Kaffee, .*: 1, höchstens 2/ }).first()).toBeVisible();
  await page.goto('/history');
  await expect(page.getByRole('main')).toContainText('Kaffee');
  await context.close();
});

test('today can be left out from its row, taken back at once or later', async ({ browser, baseURL, request }) => {
  const { context, page } = await newAccount(browser, request, baseURL!);
  await createHabit(context.request, 'Dehnen');
  await createHabit(context.request, 'Lesen');
  await page.goto('/today');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Noch 2 offen');

  const rest = async () => {
    await todayRow(page, 'Dehnen').getByRole('button', { name: 'Mehr zu Dehnen' }).click();
    await page.getByRole('dialog').getByRole('button', { name: /^Heute aussetzen/ }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Noch 1 offen');
  };
  await rest();
  const notice = page.getByRole('status').filter({ hasText: '„Dehnen“ ruht heute.' });
  await expect(notice).toBeFocused();
  await notice.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(notice).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Noch 2 offen');

  await rest();
  await page.reload();
  await page.getByText('Pausiert (1)').click();
  await todayRow(page, 'Dehnen').getByRole('button', { name: 'Mehr zu Dehnen' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Heute doch/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Noch 2 offen');

  // What is done needs no pause
  await todayRow(page, 'Lesen').getByRole('button', { name: /^Lesen/ }).click();
  await todayRow(page, 'Lesen').getByRole('button', { name: 'Mehr zu Lesen' }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: /^Notiz/ })).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('button', { name: /^Heute aussetzen/ })).toHaveCount(0);
  await page.getByRole('dialog').getByRole('link', { name: /^Gewohnheit bearbeiten/ }).click();
  await expect(page.getByRole('dialog').getByLabel('Name', { exact: true })).toHaveValue('Lesen');
  await closeSheet(page);
  await context.close();
});

test('after days away the app welcomes, and the days can become a pause', async ({ browser, baseURL, request }) => {
  const { context, page } = await newAccount(browser, request, baseURL!);
  const start = new Date(`${await today(context.request)}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 20);
  await createHabit(context.request, 'Lesen', { start_on: start.toISOString().slice(0, 10) });
  await page.goto('/today');
  const welcome = page.getByRole('region', { name: 'Willkommen zurück' });
  await expect(welcome).toBeVisible();
  expect(await axeViolations(page, 'welcome back')).toEqual([]);
  await welcome.getByRole('button', { name: 'Als Pause eintragen' }).click();
  const notice = page.getByRole('status').filter({ hasText: 'als Pause eingetragen' });
  await expect(notice).toBeVisible();
  await expect(welcome).toHaveCount(0);
  await notice.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(welcome).toBeVisible();
  await welcome.getByRole('button', { name: 'So lassen' }).click();
  await expect(welcome).toHaveCount(0);
  await page.reload();
  await expect(todayRow(page, 'Lesen')).toBeVisible();
  await expect(welcome).toHaveCount(0);
  await context.close();
});
