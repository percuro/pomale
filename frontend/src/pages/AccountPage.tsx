import { useState, type ReactNode } from 'react';
import { APP_NAME } from '../app/brand';
import { ApiKeys } from '../components/account/ApiKeys';
import { DeleteAccount } from '../components/account/DeleteAccount';
import { Devices } from '../components/account/Devices';
import { PasswordForm } from '../components/account/PasswordForm';
import { DayEndChoice, LanguageChoice, NameForm, TimezoneForm } from '../components/account/Personal';
import { ProviderLink } from '../components/account/ProviderLink';
import { Reminders } from '../components/account/Reminders';
import { YourData } from '../components/account/YourData';
import { AppearanceChoice } from '../components/AppearanceChoice';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { OnlineOnly } from '../components/common/OnlineOnly';
import { Sheet } from '../components/common/Sheet';
import {
  BellIcon,
  ClockIcon,
  ContrastIcon,
  DevicesIcon,
  DownloadIcon,
  GlobeIcon,
  KeyIcon,
  LinkIcon,
  LockIcon,
  LogoutIcon,
  MoonIcon,
  SlidersIcon,
  TrashIcon,
  UserIcon,
} from '../components/Icons';
import { SettingGroup, SettingRow } from '../components/SettingRow';
import { useCallbackParams } from '../hooks/useCallbackParams';
import { useLogout } from '../hooks/useLogout';
import { useDemo, useMeta } from '../hooks/useMeta';
import { useOidcLabel } from '../hooks/useOidcLabel';
import { useOnline } from '../hooks/useOnline';
import { useOpenSheet, useSheetAfterReturn } from '../hooks/useOpenSheet';
import { useReminderDevice, type ReminderDevice } from '../hooks/useReminderDevice';
import { useSession } from '../hooks/useSession';
import { useSessions } from '../hooks/useSessions';
import { useTokens } from '../hooks/useTokens';
import { useI18n, useT } from '../i18n/context';
import { codeMessage } from '../i18n/core';
import { storedAppearance } from '../lib/appearance';
import { dayEndTime } from '../lib/dates';
import { syncEngine } from '../lib/sync-engine';
import { activeTokens } from '../lib/tokens';

type Show = (name: string | null) => void;

/** Everything about the own account: rows that say what is set, the details behind them in a sheet. */
export function AccountPage() {
  const { me } = useSession();
  const { t } = useI18n();
  const online = useOnline();
  const provider = useOidcLabel();
  const [open, show] = useOpenSheet();
  const reminders = useReminderDevice();
  // What the OIDC callback reported (#oidc=linked, #reauth=ok, #error=…), read once
  const callback = useCallbackParams();
  useSheetAfterReturn(open, show, !!(callback.oidc || callback.reauth || callback.error));
  const [message, setDone] = useState('');
  const [arrived, setArrived] = useState(true);
  // Said while rendering: the name of the provider arrives after the first one
  const done = message || (arrived && callback.oidc === 'linked' ? t('account.oidcLinkedNow', { provider }) : '');
  const report = arrived && (callback.error || callback.reauth === 'ok') && (
    callback.error
      ? <p className="error" role="alert">{codeMessage(callback.error, t) ?? t('error.unknown')}</p>
      : <p role="status">{t('account.reauthDone')}</p>
  );
  const change: Show = (name) => {
    setDone('');
    setArrived(false);
    show(name);
  };
  const close = (message = '') => {
    change(null);
    setDone(message);
  };
  return (
    <>
      <div className="page-head">
        <h1>{t('account.title')}</h1>
        <p className="subtle">{t('account.signedInAs', { username: me.username, role: t(`role.${me.role}`) })}</p>
      </div>
      {!online && <p className="sync-banner" role="status">{t('common.offlineOnly')}</p>}
      {done && <div className="notice ok" role="status"><p>{done}</p></div>}
      {!open && report}
      <div className="settings">
        <div>
          <Personal show={change} />
          <OnDevice show={change} reminders={reminders} />
        </div>
        <div>
          <Security show={change} />
          <DataAndAccess show={change} />
        </div>
      </div>
      <p className="subtle version">{t('app.version', { name: APP_NAME, version: __APP_VERSION__ })}</p>
      {open && <OpenSheet name={open} report={report} reminders={reminders} onClose={close} />}
    </>
  );
}

function Personal({ show }: { show: Show }) {
  const { me } = useSession();
  const t = useT();
  const online = useOnline();
  const hour = me.day_end_hour ?? 0;
  return (
    <SettingGroup title={t('account.personal')}>
      <SettingRow icon={<UserIcon />} title={t('habits.name')} value={me.display_name ?? me.username} onOpen={() => show('name')} disabled={!online} />
      <SettingRow
        icon={<GlobeIcon />}
        title={t('account.language')}
        value={me.locale ? t(`language.${me.locale}`) : t('account.languageBrowser')}
        onOpen={() => show('language')}
        disabled={!online}
      />
      <SettingRow
        icon={<ClockIcon />}
        title={t('account.timezone')}
        value={(me.timezone_setting ?? me.default_timezone).replaceAll('_', ' ')}
        onOpen={() => show('timezone')}
        disabled={!online}
      />
      <SettingRow
        icon={<MoonIcon />}
        title={t('account.dayEndName')}
        value={hour === 0 ? t('account.dayEndMidnight') : dayEndTime(hour)}
        onOpen={() => show('day-end')}
        disabled={!online}
      />
    </SettingGroup>
  );
}

function OnDevice({ show, reminders }: { show: Show; reminders: ReminderDevice }) {
  const t = useT();
  const online = useOnline();
  return (
    <SettingGroup title={t('account.onDevice')}>
      <SettingRow icon={<ContrastIcon />} title={t('appearance.title')} value={t(`appearance.${storedAppearance()}`)} onOpen={() => show('appearance')} />
      {reminders.enabled && (
        <SettingRow
          icon={<BellIcon />}
          title={t('push.title')}
          value={reminders.checked ? t(`push.short.${reminders.state}`) : t('app.loading')}
          onOpen={() => show('reminders')}
          disabled={!online}
        />
      )}
    </SettingGroup>
  );
}

function Security({ show }: { show: Show }) {
  const { me } = useSession();
  const t = useT();
  const online = useOnline();
  const meta = useMeta();
  const provider = useOidcLabel();
  // The demo account is shared: no password, sessions, keys or deleting
  const demo = useDemo();
  const own = meta.isSuccess && !demo;
  const sessions = useSessions(own);
  const tokens = useTokens(own);
  const keys = activeTokens(tokens.data ?? []).length;
  const linkable = meta.data?.oidc != null || me.oidc != null;
  if (demo && !linkable) return null;
  return (
    <SettingGroup title={t('account.security')}>
      {linkable && (
        <SettingRow
          icon={<LinkIcon />}
          title={t('account.signInWith', { provider })}
          value={t(me.oidc ? 'account.linked' : 'account.notLinked')}
          onOpen={() => show('signin')}
          disabled={!online}
        />
      )}
      {!demo && (meta.data?.password_login ?? true) && (
        <SettingRow icon={<LockIcon />} title={t('account.password')} value={t(me.has_password ? 'account.passwordIsSet' : 'account.passwordNone')} onOpen={() => show('password')} disabled={!online} />
      )}
      {!demo && (
        <SettingRow
          icon={<DevicesIcon />}
          title={t('account.sessions')}
          value={sessions.data && t('account.sessionCount', { count: sessions.data.length })}
          onOpen={() => show('devices')}
          disabled={!online}
        />
      )}
      {!demo && (
        <SettingRow
          icon={<KeyIcon />}
          title={t('tokens.title')}
          value={tokens.data && (keys === 0 ? t('tokens.countNone') : t('tokens.count', { count: keys }))}
          onOpen={() => show('keys')}
          disabled={!online}
        />
      )}
    </SettingGroup>
  );
}

function DataAndAccess({ show }: { show: Show }) {
  const { me } = useSession();
  const t = useT();
  const online = useOnline();
  const demo = useDemo();
  const logout = useLogout();
  const [unsent, setUnsent] = useState(0);
  const leave = () => {
    // Unsent changes stay on this device; ask before leaving them behind
    const waiting = syncEngine.getSnapshot().ops.length;
    if (waiting > 0) setUnsent(waiting);
    else logout.mutate();
  };
  return (
    <>
      <SettingGroup title={t('account.dataAndAccess')}>
        <SettingRow icon={<DownloadIcon />} title={t('data.title')} value={t('data.short')} onOpen={() => show('data')} disabled={!online} />
        {me.role === 'admin' && <SettingRow icon={<SlidersIcon />} title={t('nav.admin')} value={t('admin.short')} to="/admin" />}
        <SettingRow icon={<LogoutIcon />} title={t('nav.logout')} onAct={leave} disabled={logout.isPending} />
        {!demo && <SettingRow icon={<TrashIcon />} title={t('account.delete')} danger onOpen={() => show('delete')} disabled={!online} />}
      </SettingGroup>
      {logout.isError && <p className="error" role="alert">{t('logout.failed')}</p>}
      <ConfirmDialog
        open={unsent > 0}
        title={t('logout.title')}
        confirmLabel={t('logout.confirm')}
        busy={logout.isPending}
        onConfirm={() => logout.mutate(undefined, { onSettled: () => setUnsent(0) })}
        onCancel={() => setUnsent(0)}
      >
        <p>{t('logout.pending', { count: unsent })}</p>
      </ConfirmDialog>
    </>
  );
}

interface OpenSheetProps {
  name: string;
  /** What the way to the provider and back brought */
  report: ReactNode;
  reminders: ReminderDevice;
  /** With a sentence for the page, when something was done */
  onClose: (message?: string) => void;
}

/** The sheet of that name; nothing for a name that is unknown or not for this account. */
function OpenSheet({ name, report, reminders, onClose }: OpenSheetProps) {
  const { me } = useSession();
  const { t, format } = useI18n();
  const meta = useMeta().data;
  const demo = useDemo();
  const provider = useOidcLabel();
  const done = () => onClose(t('common.saved'));
  const sheet = (row: string, title: string, children: ReactNode, more: { text?: string; fields?: boolean; offline?: boolean } = {}) => {
    const { offline, ...rest } = more;
    return (
      <Sheet key={name} name={row} title={title} onClose={() => onClose()} {...rest}>
        {report}
        {offline ? children : <OnlineOnly>{children}</OnlineOnly>}
      </Sheet>
    );
  };
  switch (name) {
    case 'name':
      return sheet(t('habits.name'), t('account.nameTitle'), <NameForm onDone={done} />, { fields: true });
    case 'language':
      return sheet(t('account.language'), t('account.languageTitle'), <LanguageChoice />);
    case 'timezone':
      return sheet(t('account.timezone'), t('account.timezoneTitle'), <TimezoneForm onDone={done} />);
    case 'day-end':
      return sheet(t('account.dayEndName'), t('account.dayEndTitle'), <DayEndChoice />, { text: t('account.dayEndHint') });
    case 'appearance':
      return sheet(
        t('appearance.title'),
        t('appearance.question'),
        <AppearanceChoice label={t('appearance.title')} options={{ auto: t('appearance.auto'), light: t('appearance.light'), dark: t('appearance.dark') }} />,
        { text: t('appearance.hint'), offline: true },
      );
    case 'reminders':
      if (!reminders.enabled) return null;
      return sheet(t('push.title'), t('push.question'), <Reminders device={reminders} />, { text: t('push.intro') });
    case 'signin':
      if (meta?.oidc == null && me.oidc == null) return null;
      return sheet(
        t('account.signInWith', { provider }),
        t(me.oidc ? 'account.linkedTitle' : 'account.oidcLinkTitle', { provider }),
        <ProviderLink />,
        {
          text: me.oidc
            ? t('account.oidcLinked', { provider, who: me.oidc.email ?? me.oidc.preferred_username ?? me.username, date: format.dateTime(me.oidc.linked_at) })
            : t('account.oidcNotLinked', { provider }),
        },
      );
    case 'password':
      if (demo || meta?.password_login === false) return null;
      return sheet(
        t('account.password'),
        t(me.has_password ? 'account.changePassword' : 'account.setPassword'),
        <PasswordForm onDone={() => onClose(t(me.has_password ? 'account.passwordChanged' : 'account.passwordSet'))} />,
        { text: me.has_password ? undefined : t('account.noPasswordIntro'), fields: true },
      );
    case 'devices':
      if (demo) return null;
      return sheet(t('account.sessions'), t('account.sessionsTitle'), <Devices />);
    case 'keys':
      if (demo) return null;
      return sheet(t('tokens.title'), t('tokens.question'), <ApiKeys />, { text: t('tokens.intro') });
    case 'data':
      return sheet(t('data.title'), t('data.question'), <YourData />, { text: t('data.intro') });
    case 'delete':
      if (demo) return null;
      return sheet(t('account.delete'), t('account.deleteTitle'), <DeleteAccount />, { text: t('account.deleteText') });
    default:
      return null;
  }
}
