import { APP_NAME } from '../../app/brand';
import { lazy, Suspense, useEffect, useRef, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Me } from '../../lib/types';
import { ME_KEY, useMe } from '../../hooks/useMe';
import { SessionContext } from '../../hooks/useSession';
import { useToday } from '../../hooks/useToday';
import { useErrorText, useI18n } from '../../i18n/context';
import { useDemo, useMeta } from '../../hooks/useMeta';
import { SyncBridge } from '../sync/SyncBridge';
import { WorkerBridge } from '../sync/WorkerBridge';
import { SyncStatus } from '../sync/SyncStatus';
import { BrandMark } from '../BrandMark';
import { ChartIcon, CheckCircleIcon, ChecklistIcon, ChevronLeftIcon, UserIcon, WeekIcon } from '../Icons';
import { openedFromHome } from '../../lib/entry';
import { TimezoneHint } from './TimezoneHint';
import { Loading } from './Loading';
import { loadChunk } from '../../app/lazy';
import { useOidcLabel } from '../../hooks/useOidcLabel';
import { useViaProvider } from '../../hooks/useViaProvider';
import { CONNECT_PATH, connectRequest } from '../../lib/connect';
import { loginReturnPath, startOidc } from '../../lib/oidc';

// Signed out is rare with long sessions: login, setup and joining through the overview load when needed
const LoginPage = lazy(() => loadChunk(() => import('../../pages/LoginPage')).then((m) => ({ default: m.LoginPage })));
const SetupPage = lazy(() => loadChunk(() => import('../../pages/SetupPage')).then((m) => ({ default: m.SetupPage })));
const JoinConnectPage = lazy(() => loadChunk(() => import('../../pages/JoinConnectPage')).then((m) => ({ default: m.JoinConnectPage })));

export function AppLayout() {
  const me = useMe();
  const queryClient = useQueryClient();
  const { t } = useI18n();
  const [via, viaDone] = useViaProvider();
  // Signed in: nothing left to pass through, also not after logging out
  if (via && me.data) viaDone();

  useEffect(() => {
    const onUnauthorized = () => queryClient.setQueryData(ME_KEY, null);
    window.addEventListener('habit:unauthorized', onUnauthorized);
    return () => window.removeEventListener('habit:unauthorized', onUnauthorized);
  }, [queryClient]);

  if (me.isPending) {
    return <Loading />;
  }
  if (me.isError) {
    return (
      <main className="center">
        <p role="alert">{t('app.serverUnreachable')}</p>
        <button type="button" className="button" onClick={() => me.refetch()}>{t('app.retry')}</button>
      </main>
    );
  }
  if (!me.data) {
    return <SignedOut via={via} />;
  }
  return <SignedIn me={me.data} />;
}

function SignedOut({ via }: { via: boolean }) {
  const meta = useMeta();
  const { pathname } = useLocation();
  const { setAccountLocale } = useI18n();
  useEffect(() => setAccountLocale(null), [setAccountLocale]);
  if (meta.isPending) {
    return <Loading />;
  }
  if (meta.data?.setup_needed) {
    return <Suspense fallback={<Loading />}><SetupPage /></Suspense>;
  }
  // Somebody the overview invited: makes the account and connects in one go
  if (pathname === CONNECT_PATH && connectRequest()?.invite) {
    return <Suspense fallback={<Loading />}><JoinConnectPage /></Suspense>;
  }
  return via && meta.data?.oidc ? <PassThrough /> : <Suspense fallback={<Loading />}><LoginPage /></Suspense>;
}

/**
 * Opened from another app with ?via=provider and no session: the login at the provider starts at
 * once and comes back to this page. When it cannot start, the login page shows why; a failed login
 * comes back to /login#error=…, without the parameter, so never twice.
 */
function PassThrough() {
  const { t } = useI18n();
  const errorText = useErrorText();
  const provider = useOidcLabel();
  const { pathname } = useLocation();
  const { mutate, isError, error } = useMutation({
    mutationFn: (returnTo: string) => startOidc('/v1/auth/oidc/start', { purpose: 'login', return_to: returnTo }),
  });
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    mutate(loginReturnPath(pathname));
  }, [mutate, pathname]);

  if (isError) {
    return <Suspense fallback={<Loading />}><LoginPage error={errorText(error)} /></Suspense>;
  }
  return <main className="center"><p role="status">{t('oidc.redirecting', { provider })}</p></main>;
}

function SignedIn({ me }: { me: Me }) {
  // Older cached "me" from before 0.9 has no day end: midnight
  const { today, beforeDayEnd } = useToday(me.timezone, me.day_end_hour ?? 0, me.today);
  const { t, setAccountLocale } = useI18n();
  const demo = useDemo();
  useEffect(() => setAccountLocale(me.locale), [me.locale, setAccountLocale]);
  usePageChange();

  return (
    <SessionContext.Provider value={{ me, today, beforeDayEnd }}>
      <a className="skip-link" href="#content">{t('app.skipToContent')}</a>
      {demo && <p className="banner demo-banner">{t('demo.banner')}</p>}
      <header className="topbar">
        <HomeLink />
        <NavLink to="/" className="brand" viewTransition><BrandMark />{APP_NAME}</NavLink>
        <nav className="appnav" aria-label={t('nav.label')}>
          <NavItem to="/today" icon={<CheckCircleIcon />}>{t('nav.today')}</NavItem>
          <NavItem to="/week" icon={<WeekIcon />}>{t('nav.week')}</NavItem>
          <NavItem to="/history" icon={<ChartIcon />}>{t('nav.history')}</NavItem>
          <NavItem to="/habits" icon={<ChecklistIcon />}>{t('nav.habits')}</NavItem>
        </nav>
        <span className="spacer" />
        {/* Account, administration and logging out live on the account page: the bar is for places, not actions */}
        <NavLink to="/account" className="icon-button" viewTransition aria-label={t('nav.account')}>
          <UserIcon />
        </NavLink>
      </header>
      <SyncBridge owner={me} />
      <WorkerBridge />
      {/* Screen readers hear the name of the page after a change of page */}
      <p id={ANNOUNCER_ID} className="sr-only" role="status" />
      <main id="content" className="content wide" tabIndex={-1}>
        <TimezoneHint me={me} />
        <SyncStatus />
        <Outlet />
      </main>
    </SessionContext.Provider>
  );
}

/** One place of the navigation: icon and a short word; the active one gets the highlight. */
function NavItem({ to, icon, children }: { to: string; icon: ReactNode; children: ReactNode }) {
  return (
    <NavLink to={to} viewTransition>
      <span className="nav-icon">{icon}</span>
      <span className="nav-label">{children}</span>
    </NavLink>
  );
}

/**
 * The window title follows the heading of the page ("Week · pomale"): an installed
 * app shows it in its window and in the task switcher, a browser in its tab.
 *
 * After a change of page (not on the first load, not after a redirect) the focus moves to the
 * start of the content, as after a page load, and the new heading is announced once it shows.
 */
const ANNOUNCER_ID = 'page-announcer';

function announce(text: string) {
  const region = document.getElementById(ANNOUNCER_ID);
  if (region) region.textContent = text;
}

/** The name of the page. Where the headline is how things stand, `data-page` has the name: it stays while the figures move. */
function pageName(main: HTMLElement | null): string | undefined {
  const heading = main?.querySelector('h1');
  return heading?.dataset.page ?? heading?.textContent?.trim();
}

function usePageChange() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  const firstPath = useRef(true);
  const announcePending = useRef(false);

  useEffect(() => {
    if (firstPath.current) {
      firstPath.current = false;
      return;
    }
    if (navigationType === 'REPLACE') return;
    const main = document.getElementById('content');
    main?.focus({ preventScroll: true });
    // A page from the main chunk is already there; one that still loads its data gets its heading later
    const name = pageName(main);
    announcePending.current = !name;
    announce(name ?? '');
  }, [pathname, navigationType]);

  useEffect(() => {
    const main = document.getElementById('content');
    if (!main) return;
    const update = () => {
      const name = pageName(main);
      const title = name ? `${name} · ${APP_NAME}` : APP_NAME;
      if (document.title !== title) document.title = title;
      if (name && announcePending.current) {
        announcePending.current = false;
        announce(name);
      }
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(main, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      document.title = APP_NAME;
    };
  }, []);
}

/**
 * The way back to the household's overview: only in a tab opened from there (lib/entry.ts), and
 * only to the address the operator configured (VORZIMMA_URL), never one from the request.
 */
function HomeLink() {
  const { t } = useI18n();
  const url = useMeta().data?.vorzimma_url;
  if (!url || !openedFromHome()) return null;
  return (
    <a className="home-link" href={url} aria-label={t('nav.backHome', { name: 'vorzimma' })}>
      <ChevronLeftIcon />
      vorzimma
    </a>
  );
}
