import { useMutation, useQueryClient } from '@tanstack/react-query';
import { SESSIONS_KEY, useSessions } from '../../hooks/useSessions';
import { useErrorText, useI18n } from '../../i18n/context';
import { apiFetch } from '../../lib/api';

/** Where this account is signed in, and signing out there. */
export function Devices() {
  const { t, format } = useI18n();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const sessions = useSessions();
  const refresh = () => queryClient.invalidateQueries({ queryKey: SESSIONS_KEY });
  const revoke = useMutation({
    mutationFn: (id: number) => apiFetch<void>(`/v1/account/sessions/${id}`, { method: 'DELETE' }),
    onSuccess: refresh,
  });
  const revokeOthers = useMutation({
    mutationFn: () => apiFetch<void>('/v1/account/sessions/revoke-others', { method: 'POST' }),
    onSuccess: refresh,
  });
  const error = sessions.error ?? revoke.error ?? revokeOthers.error;
  const others = (sessions.data ?? []).filter((session) => !session.current);
  return (
    <>
      {sessions.isPending && <p>{t('app.loading')}</p>}
      <ul className="list">
        {(sessions.data ?? []).map((session) => {
          const device = session.device ?? t('account.unknownDevice');
          return (
            <li key={session.id} className="row wrap">
              <span className="main">
                <span className="title">{device}</span>
                <span className="meta">
                  {session.current && `${t('account.thisDevice')} · `}
                  {t('account.sessionInfo', { created: format.dateTime(session.created_at), seen: format.dateTime(session.last_seen_at) })}
                </span>
              </span>
              {!session.current && (
                <button
                  type="button"
                  className="button small"
                  disabled={revoke.isPending}
                  onClick={() => revoke.mutate(session.id)}
                  aria-label={t('account.logoutSessionLabel', { device })}
                >
                  {t('account.logoutSession')}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {error && <p className="error" role="alert">{errorText(error)}</p>}
      {others.length > 1 && (
        <button type="button" className="button wide" disabled={revokeOthers.isPending} onClick={() => revokeOthers.mutate()}>
          {t('account.logoutOthers')}
        </button>
      )}
    </>
  );
}
