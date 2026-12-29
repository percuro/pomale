import { expect, test, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { SETUP_CHECK } from '../global-setup';
import {
  axeViolations,
  closeSheet,
  createHabit,
  createLink,
  freshContext,
  newAccount,
  openRow,
  sheetOverflow,
  sidewaysOverflow,
  today,
  todayRow,
  uniqueName,
} from './helpers';

// The page scans in design.spec.ts see each page as it loads. These see what only appears after
// a click (dialogs, forms, results), the pages without an account, and the English interface.
// Without motion: a scan during a transition measures sizes and colours halfway.

async function heading(page: Page) {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForLoadState('networkidle');
}

test('the setup page of a fresh instance has no violations and fits 320 px', async () => {
  test.skip(!existsSync(SETUP_CHECK), 'the instance was set up before this run');
  const { violations, overflow } = JSON.parse(readFileSync(SETUP_CHECK, 'utf8')) as { violations: string[]; overflow: number };
  expect(violations).toEqual([]);
  expect(overflow).toBeLessThanOrEqual(0);
});

for (const scheme of ['light', 'dark'] as const) {
  test(`pages without an account have no violations and fit 320 px (${scheme})`, async ({ browser, baseURL, request }) => {
    const link = new URL(await createLink(request));
    const context = await freshContext(browser, baseURL!);
    const page = await context.newPage();
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    const found: string[] = [];
    const pages = {
      login: '/',
      invitation: `${link.pathname}${link.hash}`,
      // Without a token: the same error state as a used link, without counting as a failed attempt
      'invitation without a token': '/invite',
      registration: '/register',
    };
    for (const [label, path] of Object.entries(pages)) {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto(path);
      await heading(page);
      found.push(...(await axeViolations(page, label)));
      await page.setViewportSize({ width: 320, height: 640 });
      expect(await sidewaysOverflow(page), label).toBeLessThanOrEqual(0);
    }
    await context.close();
    expect(found).toEqual([]);
  });

  test(`dialogs, forms and results have no violations (${scheme})`, async ({ page, context, request, browser, baseURL }) => {
    // A dozen scans in one go: three times the usual time, for WebKit on a busy machine
    test.slow();
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    const plain = uniqueName('Lesen');
    const water = uniqueName('Wasser');
    const group = uniqueName('Abends');
    await createHabit(request, plain);
    await createHabit(request, water, { goal_type: 'quantity', target: 8, unit: 'Gläser' });
    const old = await createHabit(request, uniqueName('Alt'));
    expect((await request.post(`/api/v1/habits/${old.id}/archive`)).ok()).toBeTruthy();
    expect((await request.post('/api/v1/groups', { data: { name: group } })).ok()).toBeTruthy();
    const found: string[] = [];
    const scan = async (label: string) => found.push(...(await axeViolations(page, label)));

    await page.goto('/today');
    await heading(page);
    await todayRow(page, plain).getByRole('button', { name: `Mehr zu ${plain}` }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await scan('sheet of a habit today');
    await page.getByRole('dialog').getByRole('button', { name: /^Notiz/ }).click();
    await expect(page.getByLabel('Notiz (optional)')).toBeVisible();
    await scan('note');
    await page.keyboard.press('Escape');

    await context.setOffline(true);
    await todayRow(page, plain).getByRole('button', { name: new RegExp(plain) }).first().click();
    await expect(page.getByRole('status').filter({ hasText: 'Offline' })).toBeVisible();
    await expect(todayRow(page, plain)).toContainText('wartet auf Übertragung');
    await scan('offline and waiting');
    await context.setOffline(false);
    await expect(todayRow(page, plain)).not.toContainText('wartet auf Übertragung');

    await page.goto('/week');
    await heading(page);
    await page.getByRole('button', { name: new RegExp(`^${water}, .*: 0 von 8`) }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await scan('amount dialog');
    await page.keyboard.press('Escape');

    await page.goto('/habits');
    await heading(page);
    const habit = await openRow(page, plain);
    await habit.getByRole('button', { name: /^Kurzbefehl/ }).click();
    await habit.getByRole('button', { name: 'Schlüssel anlegen' }).click();
    await expect(habit.getByRole('status').filter({ hasText: 'angelegt' })).toBeVisible();
    await expect(habit.getByText(/^Bearer pm_/)).toBeVisible();
    await scan('shortcut key');
    await closeSheet(page);
    await (await openRow(page, plain)).getByRole('button', { name: /^Bearbeiten/ }).click();
    await expect(page.getByRole('button', { name: 'Speichern' })).toBeVisible();
    await scan('editing a habit');
    await closeSheet(page);
    await openRow(page, 'Archiviert');
    await scan('archived habits');
    await closeSheet(page);
    const groups = await openRow(page, 'Gruppen');
    await groups.getByRole('button', { name: `Gruppe ${group} bearbeiten` }).click();
    await groups.getByRole('button', { name: 'Gruppe löschen' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await scan('confirmation');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Abbrechen' }).click();

    await page.goto('/account');
    await heading(page);
    const keys = await openRow(page, 'Schlüssel für andere Apps');
    await keys.getByLabel('Name').fill(uniqueName('Skript'));
    await keys.getByRole('button', { name: 'Schlüssel anlegen' }).click();
    await expect(keys.getByRole('status').filter({ hasText: 'angelegt' })).toBeVisible();
    await scan('new key');
    await page.goto('/admin');
    await heading(page);
    await page.getByRole('button', { name: 'Einladen', exact: true }).click();
    await page.getByRole('button', { name: 'Link erstellen' }).click();
    await expect(page.getByRole('button', { name: 'Fertig, Link ausblenden' })).toBeVisible();
    await scan('invitation link');
    await closeSheet(page);
    const backups = await openRow(page, 'Backups');
    await backups.getByRole('button', { name: 'Jetzt sichern' }).click();
    await expect(backups.getByRole('status').first()).toBeVisible();
    await scan('backup result');

    // Importing is offered only to an account without habits: a new one, with this account's export
    const file = await (await request.get('/api/v1/export.json')).text();
    const account = await newAccount(browser, request, baseURL!);
    await account.page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await account.page.goto('/account');
    await heading(account.page);
    const data = await openRow(account.page, 'Deine Daten');
    await data.getByLabel('Export-Datei (.json)').setInputFiles({ name: 'pomale.json', mimeType: 'application/json', buffer: Buffer.from(file) });
    await expect(data.getByText(/Die Datei enthält/)).toBeVisible();
    found.push(...(await axeViolations(account.page, 'import preview')));
    await account.context.close();

    expect(found).toEqual([]);
  });
}

for (const scheme of ['light', 'dark'] as const) {
  test(`sheets and the sorting mode have no violations and fit 320 px (${scheme})`, async ({ page, request, browser, baseURL }) => {
    test.slow();
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    const name = uniqueName('Blatt');
    const habit = await createHabit(request, name, { cue: 'nach dem Abendessen', reminders: ['20:00'] });
    // Two, so that there is something to sort
    await createHabit(request, uniqueName('Blatt'));
    expect((await request.post('/api/v1/groups', { data: { name: uniqueName('Morgens') } })).ok()).toBeTruthy();
    const day = await today(request);
    const created = await request.post('/api/v1/pauses', { data: { habit_id: habit.id, start_on: day, end_on: day, reason: 'Urlaub' } });
    expect(created.status(), await created.text()).toBe(201);
    const { id: pause } = (await created.json()) as { id: number };
    const person = await newAccount(browser, request, baseURL!);
    await person.context.close();

    const found: string[] = [];
    const size = page.viewportSize()!;
    /** axe at the usual width, then the sideways scroll of sheet and page at 320 px */
    const scan = async (label: string, sheet = true) => {
      await page.waitForLoadState('networkidle');
      found.push(...(await axeViolations(page, label)));
      await page.setViewportSize({ width: 320, height: 640 });
      if (sheet) expect(await sheetOverflow(page), label).toBeLessThanOrEqual(0);
      expect(await sidewaysOverflow(page), label).toBeLessThanOrEqual(0);
      await page.setViewportSize(size);
    };
    const dialog = page.getByRole('dialog');
    const visit = async (path: string) => {
      await page.goto(path);
      await expect(dialog).toBeVisible();
      await page.waitForLoadState('networkidle');
    };

    await visit('/habits?open=new');
    await dialog.getByText('Mehr', { exact: true }).click();
    await expect(dialog.getByLabel('Beginnt am')).toBeVisible();
    await scan('new habit');

    await visit(`/habits?open=habit-${habit.id}`);
    await scan('habit');
    await dialog.getByRole('button', { name: /^Bearbeiten/ }).click();
    await expect(dialog.getByRole('button', { name: 'Speichern' })).toBeVisible();
    await scan('habit edit');

    await visit('/habits?open=groups');
    await expect(dialog.getByRole('button', { name: /bearbeiten$/ }).first()).toBeVisible();
    await scan('groups');
    await visit('/habits?open=pauses');
    await expect(dialog.getByRole('listitem').filter({ hasText: name })).toBeVisible();
    await scan('pauses');

    await page.goto('/habits');
    await heading(page);
    await page.getByRole('button', { name: 'Sortieren', exact: true }).click();
    await expect(page.getByRole('button', { name: `${name} sortieren` })).toBeVisible();
    await scan('sorting', false);

    // Each with something only its loaded content has
    const sheets = {
      password: () => dialog.getByLabel('Aktuelles Passwort'),
      devices: () => dialog.getByRole('listitem').filter({ hasText: 'dieses Gerät' }),
      keys: () => dialog.getByRole('button', { name: 'Schlüssel anlegen' }),
      data: () => dialog.getByText(/nur in einen Zugang ohne Gewohnheiten/),
      delete: () => dialog.getByRole('button', { name: 'Endgültig löschen' }),
      appearance: () => dialog.getByRole('radio', { name: 'Dunkel' }),
    };
    for (const [open, content] of Object.entries(sheets)) {
      await visit(`/account?open=${open}`);
      await expect(content()).toBeVisible();
      await scan(`account ${open}`);
    }

    await visit(`/admin?open=person-${person.id}`);
    await expect(dialog).toContainText(`@${person.username}`);
    await scan('person');

    expect((await request.delete(`/api/v1/pauses/${pause}`)).ok()).toBeTruthy();
    expect(found).toEqual([]);
  });
}

test('the English interface has no violations', async ({ browser, baseURL, request }) => {
  // The admin's account has German set; a new account follows the browser's language
  const account = await newAccount(browser, request, baseURL!, { locale: 'en-US' });
  const page = account.page;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await createHabit(account.context.request, uniqueName('Read'));
  const found: string[] = [];
  for (const path of ['/', '/today', '/week', '/history', '/habits', '/account']) {
    await page.goto(path);
    await heading(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    found.push(...(await axeViolations(page, path)));
  }
  await account.context.close();
  expect(found).toEqual([]);
});

test('after a change of page the focus is at the start of the content', async ({ page }) => {
  await page.goto('/today');
  await heading(page);
  await page.getByRole('navigation', { name: 'Seiten' }).getByRole('link', { name: 'Woche' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Woche' })).toBeVisible();
  await expect(page.locator('main#content')).toBeFocused();
  await expect(page.locator('#page-announcer')).toHaveText('Woche');
  // The next Tab goes into the page, not back to the navigation
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.getElementById('content')!.contains(document.activeElement))).toBe(true);
});
