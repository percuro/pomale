import { expect, test, type Page } from '@playwright/test';
import { axeViolations, closeSheet, createHabit, newAccount, openRow, setDay, today, todayRow, type Account } from './helpers';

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

test('the pebble of the day fills, and no row changes its height', async ({ browser, baseURL, request }) => {
  const account = await newAccount(browser, request, baseURL!);
  const { page } = account;
  await createHabit(account.context.request, 'Lesen', { cue: 'nach dem Abendessen' });
  await createHabit(account.context.request, 'Wasser', { goal_type: 'quantity', target: 2, unit: 'Gläser' });
  await createHabit(account.context.request, 'Laufen', { goal_type: 'weekly_count', target: 1 });
  await page.goto('/today');
  const head = page.getByRole('heading', { level: 1 });
  // The week as seven pebbles, today's over all habits (a picture, so no role to ask for)
  const week = page.getByRole('link', { name: 'Diese Woche ansehen' });
  await expect(week.locator('.pebble')).toHaveCount(7);
  const pebble = week.locator('.now .pebble');
  const level = () => pebble.evaluate((element) => Number(getComputedStyle(element).getPropertyValue('--level')));
  await expect(head).toContainText('Noch 3 offen');
  await expect(pebble).toHaveClass(/is-open/);
  const before = await heights(page);

  await todayRow(page, 'Lesen').getByRole('button', { name: /^Lesen/ }).first().click();
  await expect(head).toContainText('Noch 2 offen');
  await expect(pebble).toHaveClass(/is-part/);
  const third = await level();
  await todayRow(page, 'Wasser').getByRole('button', { name: 'Wasser: eins mehr' }).click();
  // Begun is not done: the number stays, the pebble rises
  await expect(todayRow(page, 'Wasser')).toContainText('1 von 2 Gläser');
  await expect.poll(level).toBeGreaterThan(third);
  await expect(head).toContainText('Noch 2 offen');
  await todayRow(page, 'Wasser').getByRole('button', { name: 'Wasser: eins mehr' }).click();
  await todayRow(page, 'Laufen').getByRole('button', { name: /^Laufen/ }).first().click();
  await expect(head).toContainText('Alles erledigt');
  await expect(pebble).toHaveClass(/is-done/);
  expect(await heights(page)).toEqual(before);

  // A second tap on a done row takes nothing back
  await todayRow(page, 'Lesen').getByRole('button', { name: /^Lesen/ }).first().click();
  await expect(todayRow(page, 'Lesen')).toContainText('Erledigt');
  await account.context.close();
});

test('the pebbles of a week keep apart in every width, and forced colours keep done apart from open', async ({ browser, baseURL, request }) => {
  const account = await newAccount(browser, request, baseURL!);
  const { page } = account;
  await lastWeek(account);
  await page.goto('/week');
  await page.getByRole('button', { name: 'Vorwoche' }).click();
  const row = page.getByRole('row', { name: /^Lesen/ });
  await expect(row).toContainText('5 von 7');
  // Between the phone and the table with names there is a window where both are tight
  for (const width of [320, 390, 599, 601, 699, 700, 760, 1000]) {
    await page.setViewportSize({ width, height: 800 });
    const gaps = await row.locator('.pebble').evaluateAll((all) => all.slice(1).map((next, i) => next.getBoundingClientRect().left - all[i].getBoundingClientRect().right));
    expect(gaps).toHaveLength(6);
    expect(Math.min(...gaps), `${width} px`).toBeGreaterThan(2);
  }
  await page.emulateMedia({ forcedColors: 'active' });
  // The stone and the ground it lies on are the two colours of the theme: a done day is a full one
  const [done, open] = await Promise.all([0, 6].map((day) => row.locator('.pebble').nth(day).evaluate((element) => {
    const stone = element.querySelector('.stone')!;
    const laid = getComputedStyle(stone, '::before');
    return { laid: laid.opacity, full: laid.backgroundColor, ground: getComputedStyle(stone).backgroundColor };
  })));
  expect(done.laid).toBe('1');
  expect(open.laid).toBe('0');
  expect(done.full).not.toBe(done.ground);
  await account.context.close();
});

test('the sums of a week add up to its rows', async ({ browser, baseURL, request }) => {
  const account = await newAccount(browser, request, baseURL!);
  const { page } = account;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await lastWeek(account);
  await page.goto('/week');
  await page.getByRole('button', { name: 'Vorwoche' }).click();
  const row = (name: string) => page.getByRole('row').filter({ has: page.getByRole('rowheader', { name }) });
  // Seven days, then the week as a whole
  const sums = row('Erledigt je Tag').getByRole('gridcell');
  await expect(sums).toHaveCount(8);
  await expect(sums.last()).toContainText('Insgesamt: 12 von 14');
  await expect(page.getByRole('main')).toContainText('2 blieben offen.');
  await expect(row('Lesen')).toContainText('5 von 7');
  await expect(row('Dehnen')).toContainText('7 von 7');
  await expect(sums.first()).toContainText('Montag: 2 erledigt');
  await expect(sums.nth(6)).toContainText('Sonntag: 1 erledigt');
  expect(await axeViolations(page, 'last week')).toEqual([]);

  // Filling the two gaps: the sentence follows the numbers
  for (const day of ['Samstag', 'Sonntag']) await page.getByRole('button', { name: new RegExp(`^Lesen, ${day}`) }).click();
  await expect(sums.last()).toContainText('14 von 14');
  await expect(page.getByRole('main')).toContainText('Nichts blieb offen.');
  await account.context.close();
});

test('the history starts with its figures', async ({ browser, baseURL, request }) => {
  const account = await newAccount(browser, request, baseURL!);
  const { page } = account;
  await lastWeek(account);
  await page.goto('/history');
  const choice = page.getByRole('link', { name: /^Lesen:/ });
  await choice.click();
  await expect(choice).toHaveAttribute('aria-current', 'true');
  const figures = page.getByRole('region', { name: 'Lesen', exact: true });
  const four = figures.getByRole('definition');
  // A longer period is only shown once it says something else: here there are the 4 weeks alone
  await expect(figures.getByRole('term')).toHaveText(['Letzte 4 Wochen']);
  // Due are the seven days of last week and those of this one before today
  await expect(four).toContainText(/\b5 von (7|8|9|10|11|12|13)$/);
  // The row in the year counts the same
  const quota = (await four.innerText()).match(/\d+ von \d+/)![0];
  await expect(choice).toHaveAccessibleName(new RegExp(`^Lesen: ${quota},`));
  await account.context.close();
});

test('light or dark is a choice of this device', async ({ page }) => {
  const dark = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() === '#131610');
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto('/account');
  const choice = await openRow(page, 'Darstellung');
  await expect(choice.getByRole('radio', { name: 'Wie das Gerät' })).toBeChecked();
  expect(await dark()).toBe(false);
  await choice.getByRole('radio', { name: 'Dunkel' }).check();
  expect(await dark()).toBe(true);
  await page.goto('/today');
  await expect(page.getByRole('heading', { level: 1, name: 'Heute' })).toBeVisible();
  expect(await dark()).toBe(true);
  expect(await axeViolations(page, 'dark by choice')).toEqual([]);
  await page.goto('/account');
  await (await openRow(page, 'Darstellung')).getByRole('radio', { name: 'Wie das Gerät' }).check();
  expect(await dark()).toBe(false);
  await closeSheet(page);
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
