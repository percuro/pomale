import { createHash, randomBytes } from 'node:crypto';
import { expect, request as newRequest, test, type Browser, type Page } from '@playwright/test';
import { axeViolations, createHabit, dayState, freshContext, openRow, sidewaysOverflow, today, uniqueName } from './helpers';
import { dexLogin, forgetProviderAccounts, OIDC } from './oidc-helpers';

// VORZIMMA_URL of the E2E instance (local.sh); nothing answers there, the browser only goes there
const HOME = 'https://home.example.org';
const ADMIN_PASSWORD = process.env.E2E_PASSWORD ?? 'e2e-passwort-123';

let made = 0;
const username = () => `sso${Date.now().toString(36)}${(made += 1)}`;

/** What the overview would open: its secret stays with it, only the hash travels. */
function ask(scopes: string) {
  const verifier = randomBytes(32).toString('base64url');
  const state = randomBytes(24).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { verifier, state, address: `/connect?via=provider#state=${state}&code_challenge=${challenge}&scopes=${scopes}` };
}

/** Where the page sends the browser, without going there. */
async function wayBack(page: Page, press: () => Promise<void>) {
  await page.route(`${HOME}/**`, (route) => route.fulfill({ contentType: 'text/html', body: '<h1>vorzimma</h1>' }));
  await press();
  await page.waitForURL(`${HOME}/connected**`);
  return new URLSearchParams(new URL(page.url()).hash.slice(1));
}

test('the overview is connected once and may then check off, also yesterday', async ({ page, request, baseURL }) => {
  const name = uniqueName('Lesen');
  const day = await today(request);
  const yesterday = new Date(Date.parse(day) - 86_400_000).toISOString().slice(0, 10);
  const habit = await createHabit(request, name, { start_on: yesterday });
  const { verifier, state, address } = ask('read,checkin,unknown');

  await page.goto(address);
  await expect(page.getByRole('heading', { level: 1, name: 'Mit vorzimma verbinden' })).toBeVisible();
  await expect(page.getByText('vorzimma (home.example.org) möchte')).toBeVisible();
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(2);
  // The request is off the address, and a reload keeps it
  expect(new URL(page.url()).hash).toBe('');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Verbinden' })).toBeVisible();
  expect(await axeViolations(page, 'connect')).toEqual([]);
  expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
  const back = await wayBack(page, () => page.getByRole('button', { name: 'Verbinden' }).click());
  expect(back.get('state')).toBe(state);

  // The overview's server: no cookie, no CSRF header
  const server = await newRequest.newContext({ baseURL, storageState: { cookies: [], origins: [] }, extraHTTPHeaders: {} });
  const answer = await server.post('/api/v1/connect/token', { data: { code: back.get('code'), code_verifier: verifier } });
  expect(answer.status(), await answer.text()).toBe(201);
  const key = (await answer.json()) as { token: string; scopes: string[] };
  expect(key.scopes).toEqual(['read', 'checkin']);
  const headers = { Authorization: `Bearer ${key.token}` };
  const done = await server.put(`/api/v1/habits/${habit.id}/days/${yesterday}`, { headers, data: { done: true } });
  expect(done.status(), await done.text()).toBe(200);
  expect((await dayState(request, habit.id, yesterday)).done).toBe(true);

  // Answered: opening the page again has nothing to confirm
  await page.goto('/connect');
  await expect(page.getByText('Hier ist gerade nichts zu bestätigen')).toBeVisible();
  // Listed among the keys, and gone once the overview ends it
  await page.goto('/account');
  const keys = await openRow(page, 'Schlüssel für andere Apps');
  // The tests share this account: another one may have left its key
  await expect(keys.getByText('home.example.org').first()).toBeVisible();
  expect((await server.delete('/api/v1/connect/token', { headers })).status()).toBe(204);
  expect((await server.get('/api/v1/today', { headers })).status()).toBe(401);
  await server.dispose();
});

test('declining goes back without a code', async ({ page }) => {
  const { state, address } = ask('read');
  await page.goto(address);
  const back = await wayBack(page, () => page.getByRole('button', { name: 'Abbrechen' }).click());
  expect(Object.fromEntries(back)).toEqual({ error: 'declined', state });
});

test('the request survives the login', async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] }, locale: 'de-AT' });
  const page = await context.newPage();
  // Without via=provider: the login form of the app itself
  await page.goto(ask('read').address.replace('?via=provider', ''));
  await expect(page.getByLabel('Benutzername')).toBeVisible();
  const kept = await page.evaluate(() => window.sessionStorage.getItem('connect-request'));
  expect(JSON.parse(kept ?? '{}')).toMatchObject({ scopes: ['read'] });
  await context.close();
});

test.describe('somebody the overview invited', () => {
  // One set of accounts at the provider, for all of these
  test.describe.configure({ mode: 'serial' });

  /** What the overview's server does: a key that may invite, and with it a one-time link. */
  async function invited(page: Page, baseURL: string) {
    const { verifier, address } = ask('read,invite');
    await page.goto(address);
    await expect(page.getByText('den du in vorzimma einlädst')).toBeVisible();
    const back = await wayBack(page, () => page.getByRole('button', { name: 'Verbinden' }).click());
    const server = await newRequest.newContext({ baseURL, storageState: { cookies: [], origins: [] }, extraHTTPHeaders: {} });
    const key = (await (await server.post('/api/v1/connect/token', { data: { code: back.get('code'), code_verifier: verifier } })).json()) as { token: string };
    const made = await server.post('/api/v1/connect/invitations', { headers: { Authorization: `Bearer ${key.token}` } });
    expect(made.status(), await made.text()).toBe(201);
    const { token } = (await made.json()) as { token: string };
    /** The overview's server again: the code becomes a key of the new account */
    const collect = async (code: string | null, secret: string) => {
      const answer = await server.post('/api/v1/connect/token', { data: { code, code_verifier: secret } });
      expect(answer.status(), await answer.text()).toBe(201);
      return (await answer.json()) as { account: string; scopes: string[] };
    };
    return { invite: token, collect };
  }

  async function open(browser: Browser, baseURL: string, invite: string, username: string) {
    const context = await freshContext(browser, baseURL);
    const page = await context.newPage();
    const asked = ask('read,checkin,invite');
    await page.goto(`${asked.address}&invite=${invite}&name=Mia&username=${username}`);
    return { context, page, asked };
  }

  test('makes the account with a password and connects on one page', async ({ page: mine, browser, baseURL }) => {
    const { invite, collect } = await invited(mine, baseURL!);
    const name = username();
    const { context, page, asked } = await open(browser, baseURL!, invite, name);
    await expect(page.getByRole('heading', { level: 1, name: 'Mit vorzimma verbinden' })).toBeVisible();
    await expect(page.getByText(`Du heißt hier Mia (@${name}).`)).toBeVisible();
    // Inviting others is nothing for a new account
    await expect(page.getByRole('listitem')).toHaveCount(2);
    expect(new URL(page.url()).hash).toBe('');
    expect(await axeViolations(page, 'join and connect')).toEqual([]);
    if (OIDC) await page.getByRole('button', { name: 'Lieber mit einem Passwort' }).click();
    await page.getByLabel('Passwort (mindestens 12 Zeichen)').fill('zweites-passwort-123');
    await page.getByLabel('Passwort wiederholen').fill('zweites-passwort-123');
    const back = await wayBack(page, () => page.getByRole('button', { name: 'Zugang anlegen und verbinden' }).click());
    expect(back.get('state')).toBe(asked.state);
    expect(await collect(back.get('code'), asked.verifier)).toMatchObject({ account: 'Mia', scopes: ['read', 'checkin'] });

    // Used: the same link again leads nowhere, and says what to do
    const again = await open(browser, baseURL!, invite, username());
    await expect(again.page.getByRole('alert')).toContainText('abgelaufen oder schon benutzt');
    await expect(again.page.getByRole('link', { name: 'vorzimma öffnen' })).toHaveAttribute('href', HOME);
    await again.context.close();

    // Signed in, the link is of no use: there is an account, only the connection is confirmed
    const late = ask('read');
    await page.goto(`${late.address}&invite=${invite}`);
    const then = await wayBack(page, () => page.getByRole('button', { name: 'Verbinden', exact: true }).click());
    expect(await collect(then.get('code'), late.verifier)).toMatchObject({ account: 'Mia' });
    await context.close();
  });

  test('does it through the provider with one tap, also with an account that is there', async ({ page: mine, browser, request, baseURL }) => {
    test.skip(!OIDC, 'needs Dex: set E2E_OIDC=1');
    await forgetProviderAccounts(request, ADMIN_PASSWORD);
    const name = username();
    // The first time it makes the account, the second time it finds it
    for (const taken of [false, true]) {
      const { invite, collect } = await invited(mine, baseURL!);
      const { context, page, asked } = await open(browser, baseURL!, invite, taken ? username() : name);
      const back = await wayBack(page, async () => {
        await page.getByRole('button', { name: 'Weiter mit Dex' }).click();
        await dexLogin(page, 'anna@example.org');
      });
      expect(back.get('state')).toBe(asked.state);
      expect(await collect(back.get('code'), asked.verifier)).toMatchObject({ account: 'Mia' });
      await page.goto('/account');
      await expect(page.getByText(`Angemeldet als ${name}`)).toBeVisible();
      await context.close();
    }
    await forgetProviderAccounts(request, ADMIN_PASSWORD);
  });
});
