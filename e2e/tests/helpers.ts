import AxeBuilder from '@axe-core/playwright';
import { expect, type APIRequestContext, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';

export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** The bars that stay in place while the page scrolls under them (phone: top bar sticky, navigation fixed). */
const BARS = '.topbar, .appnav';

/**
 * WCAG 2.2 AA violations on the page as it is now, one line each ("label: rule (count) selector").
 *
 * One exception: a target that is only too small because it scrolled half under the top bar or the
 * bottom navigation. Which one that is depends on the scroll position and on the habits other tests
 * left in the account, and scrolling frees it; it is not a target-size defect. Targets covered by
 * anything else, and the bars' own buttons, are still checked.
 */
export async function axeViolations(page: Page, label: string): Promise<string[]> {
  const result = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const violations = [];
  for (const violation of result.violations) {
    let nodes = violation.nodes;
    if (violation.id === 'target-size') {
      const kept = [];
      for (const node of nodes) {
        // Only what covers it: the check of the distance (target-offset) names the neighbours as well
        const covering = [...node.any, ...node.all, ...node.none]
          .filter((check) => check.id === 'target-size')
          .flatMap((check) => check.relatedNodes ?? []);
        const selectors = covering.map((related) => related.target.join(' '));
        const onlyBars =
          selectors.length > 0 &&
          (await page.evaluate(
            ({ target, selectors, bars }) =>
              document.querySelector(target)?.closest(bars) == null &&
              selectors.every((selector) => document.querySelector(selector)?.closest(bars) != null),
            { target: node.target.join(' '), selectors, bars: BARS },
          ));
        if (!onlyBars) kept.push(node);
      }
      nodes = kept;
    }
    if (nodes.length > 0) violations.push(`${label}: ${violation.id} (${nodes.length}) ${nodes[0].target.join(' ')}`);
  }
  return violations;
}

/** How far the page scrolls sideways (0 or less: it fits). */
export function sidewaysOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Taps a row of the habits, the account or the administration, found by the start of its name
 * (title, then what is set); the sheet it opens.
 */
export async function openRow(page: Page, title: string): Promise<Locator> {
  await page.getByRole('main').getByRole('listitem').getByRole('button', { name: new RegExp(`^${escapeRegExp(title)}`) }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  return sheet;
}

export async function closeSheet(page: Page, close = 'Schließen') {
  await page.getByRole('dialog').getByRole('button', { name: close }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

/** How far the open sheet scrolls sideways (0 or less: it fits); the page behind it does not say. */
export function sheetOverflow(page: Page): Promise<number> {
  return page
    .getByRole('dialog')
    .evaluate((dialog) =>
      Math.max(...[dialog, ...dialog.querySelectorAll('.panel, .sheet-body')].map((element) => element.scrollWidth - element.clientWidth)),
    );
}

/** One of several values shown once to take elsewhere (URL, header, key): the text behind its copy button. */
export function copyValue(scope: Locator, label: string): Locator {
  // The button reads "Kopieren: <label>"; its hidden half may be set off by a space
  const button = scope.page().getByRole('button', { name: new RegExp(`^Kopieren ?: ${escapeRegExp(label)}$`) });
  return scope.locator('.copy-row').filter({ has: button }).locator('code');
}

export interface Habit {
  id: number;
  name: string;
}

let counter = 0;

/** Unique habit name per test run, so tests never see each other's data. */
export function uniqueName(prefix: string): string {
  counter += 1;
  return `${prefix} ${Date.now().toString(36)}${counter}`;
}

export async function createHabit(request: APIRequestContext, name: string, body: Record<string, unknown> = {}) {
  const response = await request.post('/api/v1/habits', { data: { name, ...body } });
  expect(response.status(), await response.text()).toBe(201);
  return (await response.json()) as Habit;
}

export async function today(request: APIRequestContext): Promise<string> {
  const response = await request.get('/api/v1/auth/me');
  return ((await response.json()) as { today: string }).today;
}

export async function dayState(request: APIRequestContext, habitId: number, date: string) {
  const response = await request.get(`/api/v1/days?from=${date}&to=${date}`);
  const data = (await response.json()) as { habits: { id: number; days: { done: boolean; version: number }[] }[] };
  return data.habits.find((h) => h.id === habitId)!.days[0];
}

export async function setDay(request: APIRequestContext, habitId: number, date: string, done: boolean) {
  const response = await request.put(`/api/v1/habits/${habitId}/days/${date}`, { data: { done } });
  expect(response.ok(), await response.text()).toBeTruthy();
}

export function todayRow(page: Page, name: string) {
  return page.locator('li.today-row', { hasText: name });
}

export interface Account {
  context: BrowserContext;
  page: Page;
  username: string;
  password: string;
  id: number;
}

let accountCounter = 0;

/**
 * A browser without the admin's session: in Playwright Test, browser.newContext() would
 * otherwise inherit the project's storageState.
 */
export function freshContext(
  browser: Browser,
  baseURL: string,
  options: { locale?: string; timezoneId?: string; apiHeaders?: boolean } = {},
): Promise<BrowserContext> {
  return browser.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
    locale: options.locale ?? 'de-AT',
    timezoneId: options.timezoneId ?? 'UTC',
    extraHTTPHeaders: options.apiHeaders ? { 'X-Habit-CSRF': '1', Origin: baseURL } : {},
  });
}

/** A one-time link created by the admin (the default e2e account is the instance's first admin). */
export async function createLink(admin: APIRequestContext, path = '/api/v1/admin/invitations', data = {}) {
  const response = await admin.post(path, { data });
  expect(response.status(), await response.text()).toBe(201);
  return ((await response.json()) as { url: string }).url;
}

/** A second account in its own browser (own cookies), created through an invitation. */
export async function newAccount(
  browser: Browser,
  admin: APIRequestContext,
  baseURL: string,
  options: { locale?: string; timezoneId?: string; accountTimezone?: string | null } = {},
): Promise<Account> {
  const url = await createLink(admin);
  const token = url.split('#')[1];
  accountCounter += 1;
  const username = `u${Date.now().toString(36)}${accountCounter}`;
  const password = 'zweites-passwort-123';
  const context = await freshContext(browser, baseURL, { ...options, apiHeaders: true });
  const response = await context.request.post('/api/v1/invitations/accept', {
    data: { token, username, password, timezone: options.accountTimezone ?? null },
  });
  expect(response.status(), await response.text()).toBe(200);
  const { id } = (await response.json()) as { id: number };
  return { context, page: await context.newPage(), username, password, id };
}
