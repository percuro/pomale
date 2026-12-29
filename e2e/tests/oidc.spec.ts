import { expect, test, type Browser } from '@playwright/test';
import { closeSheet, createLink, freshContext, openRow } from './helpers';
import { dexLogin, forgetProviderAccounts, nav, OIDC } from './oidc-helpers';

/** Where e2e/local.sh or CI runs Dex */
const DEX = process.env.E2E_DEX_HOST ?? 'localhost:5556';

const ADMIN_PASSWORD = process.env.E2E_PASSWORD ?? 'e2e-passwort-123';

test.describe('sign-in through OIDC (Dex)', () => {
  test.skip(!OIDC, 'needs Dex: set E2E_OIDC=1');

  test.beforeEach(async ({ request }) => {
    await forgetProviderAccounts(request, ADMIN_PASSWORD);
  });

  /** Accept an invitation with the provider instead of a password */
  async function signUpWithDex(browser: Browser, request: Parameters<typeof createLink>[0], baseURL: string, email: string) {
    const url = await createLink(request);
    const context = await freshContext(browser, baseURL);
    const page = await context.newPage();
    const username = `sso${Date.now().toString(36)}`;
    await page.goto(url);
    await page.getByLabel('Benutzername').fill(username);
    await page.getByRole('button', { name: 'Weiter mit Dex' }).click();
    await dexLogin(page, email);
    await expect(nav(page)).toBeVisible();
    return { context, page, username };
  }

  test('an invited person signs up and logs in again with the provider', async ({ browser, request, baseURL }) => {
    const { context, page, username } = await signUpWithDex(browser, request, baseURL!, 'anna@example.org');
    await page.goto('/account');
    await expect(page.getByText(`Angemeldet als ${username}`)).toBeVisible();
    await expect(await openRow(page, 'Anmeldung mit Dex')).toContainText('Mit Dex verknüpft als anna@example.org');
    await closeSheet(page);
    // No password yet: the account can set one, without a current password
    const password = await openRow(page, 'Passwort');
    await expect(password.getByRole('button', { name: 'Passwort festlegen' })).toBeVisible();
    await expect(password.getByLabel('Aktuelles Passwort')).toHaveCount(0);
    await closeSheet(page);

    await page.getByRole('button', { name: 'Abmelden', exact: true }).click();
    await page.getByRole('button', { name: 'Anmelden mit Dex' }).click();
    await dexLogin(page, 'anna@example.org');
    await expect(nav(page)).toBeVisible();
    await context.close();
  });

  test('opened from another app with ?via=provider, it logs in at the provider at once', async ({ browser, request, baseURL }) => {
    const joined = await signUpWithDex(browser, request, baseURL!, 'anna@example.org');
    // Signed in already: the parameter just leaves the address
    await joined.page.goto('/week?via=provider');
    await expect(joined.page).toHaveURL(/\/week$/);
    await expect(nav(joined.page)).toBeVisible();
    await joined.context.close();

    // A new device without a session: straight to the provider, then back to the same page; the
    // way back to vorzimma survives the trip to the provider
    const fresh = await freshContext(browser, baseURL!);
    const page = await fresh.newPage();
    await page.goto('/week?via=provider&from=home');
    await expect(page).toHaveURL((url) => url.host === DEX && url.pathname.startsWith('/dex/'));
    await dexLogin(page, 'anna@example.org');
    await expect(page).toHaveURL(/\/week$/);
    await expect(nav(page)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Zurück zu vorzimma' })).toHaveAttribute('href', 'https://home.example.org');
    await fresh.close();
  });

  test('opened from vorzimma while signed in: the start leads on, and a link leads back', async ({ browser, request, baseURL }) => {
    const { context, page } = await signUpWithDex(browser, request, baseURL!, 'anna@example.org');
    // Up to 1.1 taking the marks off undid the start's redirect: the page stayed blank
    await page.goto('/?via=provider&from=home');
    await expect(page).toHaveURL(/\/(today|week)$/);
    await expect(nav(page)).toBeVisible();
    const back = page.getByRole('link', { name: 'Zurück zu vorzimma' });
    await expect(back).toHaveAttribute('href', 'https://home.example.org');
    // It stays while the tab stays in the app
    await nav(page).getByRole('link', { name: 'Verlauf' }).click();
    await expect(page).toHaveURL(/\/history$/);
    await expect(back).toBeVisible();

    // Opened on its own, in another tab: no way back
    const alone = await context.newPage();
    await alone.goto('/');
    await expect(nav(alone)).toBeVisible();
    await expect(alone.getByRole('link', { name: 'Zurück zu vorzimma' })).toHaveCount(0);
    await context.close();
  });

  test('?via=provider without an account here ends on the login page, once', async ({ browser, baseURL }) => {
    const fresh = await freshContext(browser, baseURL!);
    const page = await fresh.newPage();
    await page.goto('/?via=provider');
    await expect(page).toHaveURL((url) => url.host === DEX && url.pathname.startsWith('/dex/'));
    await dexLogin(page, 'carla@example.org');
    await expect(page.getByRole('alert')).toContainText('gibt es hier keinen Zugang');
    // The way back carries no ?via=provider: the login page stays, no second trip to the provider
    await expect(page.getByRole('button', { name: 'Anmelden mit Dex' })).toBeVisible();
    expect(new URL(page.url()).search).toBe('');
    expect(new URL(page.url()).host).not.toBe(DEX);
    await fresh.close();
  });

  test('the admin links and unlinks their account and sees it in the log', async ({ page }) => {
    await page.goto('/account');
    const signIn = await openRow(page, 'Anmeldung mit Dex');
    await signIn.getByLabel('Passwort zur Bestätigung').fill(ADMIN_PASSWORD);
    await signIn.getByRole('button', { name: 'Mit Dex verknüpfen' }).click();
    await dexLogin(page, 'ben@example.org');
    // Back on the account page, with the sheet it left from
    await expect(page.getByRole('status').filter({ hasText: 'Mit Dex verknüpft.' })).toBeVisible();
    await expect(signIn).toContainText('Mit Dex verknüpft als ben@example.org');

    await signIn.getByLabel('Passwort zur Bestätigung').fill(ADMIN_PASSWORD);
    await signIn.getByRole('button', { name: 'Verknüpfung lösen' }).click();
    await expect(signIn).toContainText('Nicht mit Dex verknüpft.');

    await page.goto('/admin');
    const log = await openRow(page, 'Protokoll');
    await expect(log.getByText('mit dem Anbieter verknüpft').first()).toBeVisible();
    await expect(log.getByText(/Anbieter-Verknüpfung von \S+ entfernt von/).first()).toBeVisible();
  });

  test('a deactivated account cannot log in with the provider', async ({ browser, request, baseURL }) => {
    const { context, username } = await signUpWithDex(browser, request, baseURL!, 'anna@example.org');
    await context.close();
    const users = (await (await request.get('/api/v1/admin/users')).json()) as { id: number; username: string }[];
    const id = users.find((user) => user.username === username)!.id;
    expect((await request.patch(`/api/v1/admin/users/${id}`, { data: { is_active: false } })).ok()).toBeTruthy();

    const fresh = await freshContext(browser, baseURL!);
    const page = await fresh.newPage();
    await page.goto('/');
    await page.getByRole('button', { name: 'Anmelden mit Dex' }).click();
    await dexLogin(page, 'anna@example.org');
    await expect(page.getByRole('alert')).toContainText('ist deaktiviert');
    await fresh.close();
  });

  test('unknown provider accounts and cancelled sign-ins show an error', async ({ browser, baseURL }) => {
    const fresh = await freshContext(browser, baseURL!);
    const page = await fresh.newPage();
    await page.goto('/');
    await page.getByRole('button', { name: 'Anmelden mit Dex' }).click();
    await dexLogin(page, 'carla@example.org');
    await expect(page.getByRole('alert')).toContainText('gibt es hier keinen Zugang');
    // The error is shown once and removed from the address bar
    expect(new URL(page.url()).hash).toBe('');

    // The provider reports that the person cancelled. Start through the API of the same browser
    // context (shares the cookies; a page.route would miss requests the service worker answers).
    const started = await page.request.post('/api/v1/auth/oidc/start', {
      data: { purpose: 'login' },
      headers: { 'X-Habit-CSRF': '1', Origin: baseURL! },
    });
    expect(started.ok(), await started.text()).toBeTruthy();
    const { authorize_url } = (await started.json()) as { authorize_url: string };
    const state = new URL(authorize_url).searchParams.get('state')!;
    await page.goto(`/api/v1/auth/oidc/callback?error=access_denied&state=${encodeURIComponent(state)}`);
    await expect(page.getByRole('alert')).toContainText('beim Anbieter abgebrochen');
    await fresh.close();
  });
});
