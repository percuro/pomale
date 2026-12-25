import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ME_KEY } from '../../hooks/useMe';
import { useMeta } from '../../hooks/useMeta';
import { useOidcLabel } from '../../hooks/useOidcLabel';
import { useSession } from '../../hooks/useSession';
import { useErrorText, useT } from '../../i18n/context';
import { apiFetch } from '../../lib/api';
import { startOidc } from '../../lib/oidc';

/** The link to the OIDC provider: make it (with the password, if there is one), or remove it. */
export function ProviderLink() {
  const { me } = useSession();
  const t = useT();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const meta = useMeta();
  const provider = useOidcLabel();
  const [password, setPassword] = useState('');
  const link = useMutation({
    mutationFn: () =>
      startOidc('/v1/auth/oidc/start', {
        purpose: 'link',
        return_to: '/account',
        ...(me.has_password ? { password } : {}),
      }),
  });
  const unlink = useMutation({
    mutationFn: () => apiFetch<void>('/v1/account/oidc', { method: 'DELETE', body: JSON.stringify({ password }) }),
    onSuccess: () => {
      setPassword('');
      void queryClient.invalidateQueries({ queryKey: ME_KEY });
    },
  });
  // Without a password there would be no way in left; without the provider nothing to link with
  if (me.oidc ? !me.has_password || meta.data?.password_login === false : meta.data?.oidc == null) return null;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (me.oidc) unlink.mutate();
    else link.mutate();
  };
  const error = link.error ?? unlink.error;
  // Stays busy while the browser leaves the page
  const leaving = link.isPending || link.isSuccess;
  return (
    <form className="form" onSubmit={submit}>
      <p className="m-0">{me.oidc ? t('account.oidcUnlinkText', { provider }) : me.has_password && t('account.oidcLinkText', { provider })}</p>
      {me.has_password && (
        <>
          <input type="text" name="username" autoComplete="username" value={me.username} readOnly hidden />
          <label className="field">
            <span>{t('account.deletePassword')}</span>
            <input type="password" name="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
        </>
      )}
      {error && <p className="error m-0" role="alert">{errorText(error)}</p>}
      <button type="submit" className={me.oidc ? 'button danger' : 'button primary'} disabled={leaving || unlink.isPending}>
        {me.oidc ? t('account.oidcUnlink') : leaving ? t('oidc.redirecting', { provider }) : t('oidc.link', { provider })}
      </button>
    </form>
  );
}
