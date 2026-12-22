import { expect, test, type Page } from '@playwright/test';
import { axeViolations, createHabit, newAccount, setDay, today, todayRow, type Account } from './helpers';

// The figures of the views say what the rows below them say. An account of its own, so other tests' habits do not count.

function addDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

const monday = (iso: string) => addDays(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));

/** Last week: "Lesen" on five of seven days, "Dehnen" on all of them. */
async function lastWeek(account: Account): Promise<string> {
  const request = account.context.request;
  const day = await today(request);
  const start = addDays(monday(day), -7);
  const read = await createHabit(request, 'Lesen', { start_on: start, color: 'blue' });
  const stretch = await createHabit(request, 'Dehnen', { start_on: start });
  for (let i = 0; i < 7; i += 1) {
    if (i < 5) await setDay(request, read.id, addDays(start, i), true);
    await setDay(request, stretch.id, addDays(start, i), true);
  }
  return day;
}

const heights = (page: Page) => page.locator('li.today-row').evaluateAll((rows) => rows.map((row) => row.getBoundingClientRect().height));

test('the ring of the day counts along, and no row changes its height', async ({ browser, baseURL, request }) => {
  const account = await newAccount(browser, request, baseURL!);
  const { page } = account;
  await createHabit(account.context.request, 'Lesen', { cue: 'nach dem Abendessen' });
  await createHabit(account.context.request, 'Wasser', { goal_type: 'quantity', target: 2, unit: 'Gläser' });
  await createHabit(account.context.request, 'Laufen', { goal_type: 'weekly_count', target: 1 });
  await page.goto('/today');
  const head = page.locator('.page-head');
  await expect(head).toContainText('0 von 3 erledigt');
  await expect(head).toContainText('3 Gewohnheiten stehen an.');
  const before = await heights(page);

  await todayRow(page, 'Lesen').getByRole('button', { name: /^Lesen/ }).first().click();
  await expect(head).toContainText('1 von 3 erledigt');
  await expect(head).toContainText('Noch 2 offen.');
  await todayRow(page, 'Wasser').getByRole('button', { name: 'Wasser: eins mehr' }).click();
  await expect(head).toContainText(/Noch 2 offen, 1\sdavon angefangen\./);
  await todayRow(page, 'Wasser').getByRole('button', { name: 'Wasser: eins mehr' }).click();
  await todayRow(page, 'Laufen').getByRole('button', { name: /^Laufen/ }).first().click();
  await expect(head).toContainText('Alle 3 für heute erledigt.');
  expect(await heights(page)).toEqual(before);

  // A second tap on a done row takes nothing back
  await todayRow(page, 'Lesen').getByRole('button', { name: /^Lesen/ }).first().click();
  await expect(todayRow(page, 'Lesen')).toContainText('Erledigt');
  await account.context.close();
});

test('the tiles of a week add up to its rows', async ({ browser, baseURL, request }) => {
  const account = await newAccount(browser, request, baseURL!);
  const { page } = account;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await lastWeek(account);
  await page.goto('/week');
  await page.getByRole('button', { name: 'Vorwoche' }).click();
  const total = page.getByRole('region', { name: 'Insgesamt' });
  await expect(total).toContainText('12 von 14');
  await expect(total).toContainText('2 blieben offen.');
  await expect(page.getByRole('rowheader', { name: /Lesen/ })).toContainText('5 von 7');
  await expect(page.getByRole('rowheader', { name: /Dehnen/ })).toContainText('7 von 7');
  const days = page.getByRole('region', { name: 'Erledigt je Tag' }).getByRole('listitem');
  await expect(days).toHaveCount(7);
  await expect(days.first()).toContainText('Montag: 2 erledigt');
  await expect(days.last()).toContainText('Sonntag: 1 erledigt');
  expect(await axeViolations(page, 'last week')).toEqual([]);

  // Filling the two gaps: the sentence follows the numbers
  for (const day of ['Samstag', 'Sonntag']) await page.getByRole('button', { name: new RegExp(`^Lesen, ${day}`) }).click();
  await expect(total).toContainText('14 von 14');
  await expect(total).toContainText('Nichts blieb offen.');
  await account.context.close();
});

test('the history starts with its figures', async ({ browser, baseURL, request }) => {
  const account = await newAccount(browser, request, baseURL!);
  const { page } = account;
  await lastWeek(account);
  await page.goto('/history');
  await page.getByLabel('Gewohnheit').selectOption({ label: 'Lesen' });
  const four = page.getByRole('region', { name: 'Letzte 4 Wochen' });
  // Due are the seven days of last week and those of this one before today
  await expect(four.locator('.fig')).toHaveText(/^5 von (7|8|9|10|11|12|13)$/);
  await expect(page.getByRole('region', { name: 'Letzte 12 Wochen' }).locator('.fig')).toHaveText(await four.locator('.fig').innerText());
  await account.context.close();
});

test('light or dark is a choice of this device', async ({ page }) => {
  const dark = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() === '#131610');
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto('/account');
  const choice = page.getByRole('region', { name: 'Darstellung' });
  await expect(choice.getByRole('button', { name: 'Wie das Gerät' })).toHaveAttribute('aria-pressed', 'true');
  expect(await dark()).toBe(false);
  await choice.getByRole('button', { name: 'Dunkel' }).click();
  expect(await dark()).toBe(true);
  await page.goto('/today');
  await expect(page.getByRole('heading', { level: 1, name: 'Heute' })).toBeVisible();
  expect(await dark()).toBe(true);
  expect(await axeViolations(page, 'dark by choice')).toEqual([]);
  await page.goto('/account');
  await choice.getByRole('button', { name: 'Wie das Gerät' }).click();
  expect(await dark()).toBe(false);
});

test('a sheet closes with its cross, with Escape and beside it, and gives the focus back', async ({ browser, baseURL, request }) => {
  const account = await newAccount(browser, request, baseURL!);
  const { page } = account;
  await createHabit(account.context.request, 'Lesen');
  await page.goto('/today');
  const opener = page.getByRole('button', { name: 'Lesen: Notiz' });
  const sheet = page.getByRole('dialog', { name: /^Notiz: Lesen, / });
  for (const close of [
    () => sheet.getByRole('button', { name: 'Schließen' }).click(),
    () => page.keyboard.press('Escape'),
    () => page.mouse.click(5, 5),
  ]) {
    // With the keyboard: Safari gives a button no focus on a tap
    await opener.focus();
    await page.keyboard.press('Enter');
    await expect(sheet.getByLabel('Notiz (optional)')).toBeFocused();
    // Come to rest: a click a few milliseconds after opening, faster than a hand, can miss in WebKit
    await sheet.evaluate(async (element) => {
      await Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished));
    });
    await close();
    await expect(sheet).toBeHidden();
    await expect(opener).toBeFocused();
  }
  await account.context.close();
});
