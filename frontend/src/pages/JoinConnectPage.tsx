import { useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { NameFields } from '../components/account/NameFields';
import { NewPasswordFields } from '../components/account/NewPasswordFields';
import { OidcButton } from '../components/account/OidcButton';
import { LanguageSwitcher } from '../components/layout/LanguageSwitcher';
import { Loading } from '../components/layout/Loading';
import { useCallbackParams } from '../hooks/useCallbackParams';
import { signedIn } from '../hooks/useMe';
import { useMeta } from '../hooks/useMeta';
import { useErrorText, useI18n } from '../i18n/context';
import { codeMessage } from '../i18n/core';
import { apiFetch } from '../lib/api';
import { browserTimeZone } from '../lib/browser';
import { agreedTo, connectRequest, declinedUrl, dropConnectRequest, keepConnectRequest, type ConnectRequest } from '../lib/connect';
import { CONNECT_SCOPES } from '../lib/tokens';
import type { InvitationInfo, Me } from '../lib/types';
import { LoginPage } from './LoginPage';

/**
 * Somebody the household's overview invited, who has no account here yet: one page says what they get
 * here and what the overview may do, makes the account and connects. ConnectPage then finishes what
 * was agreed to here (lib/connect.ts).
 */
export function JoinConnectPage() {
  const { t } = useI18n();
  const meta = useMeta();
  const [request] = useState(connectRequest);
  const [haveAccount, setHaveAccount] = useState(false);
  const token = request?.invite ?? '';
  const info = useQuery({
    queryKey: ['invitation', token],
    queryFn: () =>
      apiFetch<InvitationInfo>('/v1/invitations/inspect', { method: 'POST', body: JSON.stringify({ token }) }),
    enabled: token.length > 0,
    retry: false,
    staleTime: Infinity,
  });
  const home = meta.data?.vorzimma_url;

  if (meta.isPending || info.isPending) return <Loading />;
  if (!request || !home || !info.data) {
    return (
      <main className="center">
        <div className="card login">
          <h1>{t('connect.title')}</h1>
          <p className="m-0" role="alert">{home ? t('connect.expired') : t('connect.off')}</p>
          {home && <a className="button primary" href={home}>{t('connect.open')}</a>}
          <button type="button" className="link-button" onClick={() => { dropConnectRequest(); window.location.replace('/'); }}>
            {t('connect.haveAccount')}
          </button>
        </div>
      </main>
    );
  }
  if (haveAccount) return <LoginPage />;
  return <NewAccount request={request} home={home} onHaveAccount={() => setHaveAccount(true)} />;
}

function NewAccount({ request, home, onHaveAccount }: {
  request: ConnectRequest;
  home: string;
  onHaveAccount: () => void;
}) {
  const { t, locale } = useI18n();
  const errorText = useErrorText();
  const meta = useMeta();
  const queryClient = useQueryClient();
  const callbackError = useCallbackParams().error;
  const form = useRef<HTMLFormElement>(null);
  const [username, setUsername] = useState(request.username ?? '');
  const [displayName, setDisplayName] = useState(request.name ?? '');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  // What the overview knows already is not asked again, only shown
  const [named, setNamed] = useState(!!request.name && !!request.username && !callbackError);
  const oidc = meta.data?.oidc != null;
  const passwords = meta.data?.password_login ?? true;
  // Whoever comes from the overview through the provider needs no password here either
  const [withPassword, setWithPassword] = useState(!oidc);
  const scopes = CONNECT_SCOPES.filter((scope) => scope !== 'invite' && request.scopes.includes(scope));
  const account = () => ({
    token: request.invite,
    username,
    display_name: displayName.trim() || null,
    timezone: browserTimeZone(),
    locale,
  });

  const accept = useMutation({
    mutationFn: () =>
      apiFetch<Me>('/v1/invitations/accept', { method: 'POST', body: JSON.stringify({ ...account(), password }) }),
    onSuccess: async (me) => {
      keepConnectRequest(agreedTo(request, scopes));
      // Signed in now: the frame shows ConnectPage, which confirms
      await signedIn(queryClient, me);
    },
    onError: () => setNamed(false),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (withPassword && password === repeat) accept.mutate();
  };
  // With the provider only the username has to be valid
  const throughProvider = () => {
    const field = form.current?.elements.namedItem('username') as HTMLInputElement | null;
    if (field && !field.reportValidity()) return null;
    keepConnectRequest(agreedTo(request, scopes));
    return account();
  };
  const decline = () => {
    dropConnectRequest();
    window.location.replace(declinedUrl(home, request.state));
  };
  const error = accept.isError
    ? errorText(accept.error)
    : callbackError && (codeMessage(callbackError, t) ?? t('error.unknown'));
  const busy = accept.isPending || accept.isSuccess;

  return (
    <main className="center">
      <form className="card login" onSubmit={submit} ref={form}>
        <h1>{t('connect.title')}</h1>
        <p className="m-0">{t('connect.joinIntro', { host: new URL(home).host })}</p>
        <ul className="m-0">{scopes.map((scope) => <li key={scope}>{t(`connect.may.${scope}`)}</li>)}</ul>
        {named ? (
          <>
            <p className="m-0">
              {t('connect.joinAs', { name: displayName, username })}{' '}
              <button type="button" className="link-button" onClick={() => setNamed(false)}>{t('connect.change')}</button>
            </p>
            <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
          </>
        ) : (
          <NameFields username={username} displayName={displayName} onUsername={setUsername} onDisplayName={setDisplayName} />
        )}
        {withPassword && (
          <NewPasswordFields password={password} confirm={repeat} onPassword={setPassword} onConfirm={setRepeat} />
        )}
        {error && <p className="error" role="alert">{error}</p>}
        {withPassword && (
          <button type="submit" className="button primary" disabled={busy}>{t('connect.joinSubmit')}</button>
        )}
        {oidc && !withPassword && <OidcButton action="continue" path="/v1/invitations/oidc" primary body={throughProvider} />}
        {oidc && passwords && (
          <button type="button" className="link-button" onClick={() => setWithPassword(!withPassword)}>
            {withPassword ? t('connect.withoutPassword') : t('connect.withPassword')}
          </button>
        )}
        <button type="button" className="link-button" onClick={onHaveAccount}>{t('connect.haveAccount')}</button>
        <button type="button" className="link-button" onClick={decline} disabled={busy}>{t('common.cancel')}</button>
        <p className="subtle m-0">{t('connect.notMore')}</p>
        <LanguageSwitcher />
      </form>
    </main>
  );
}
