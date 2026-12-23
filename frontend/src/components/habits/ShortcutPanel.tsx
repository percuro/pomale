import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useErrorText, useI18n } from '../../i18n/context';
import { apiFetch } from '../../lib/api';
import { API_BASE_URL } from '../../lib/api-base';
import type { Habit } from '../../lib/types';
import { CopyRow } from '../common/CopyRow';

interface TokenRead {
  id: number;
  label: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
}

interface TokenCreated extends TokenRead {
  token: string;
}

/** Keys with which a shortcut on the phone checks off this one habit: make one, take one back. */
export function ShortcutPanel({ habit }: { habit: Habit }) {
  const { t, format } = useI18n();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const path = `/v1/habits/${habit.id}/shortcut-tokens`;
  const key = ['shortcut-tokens', habit.id];
  const tokens = useQuery({ queryKey: key, queryFn: () => apiFetch<TokenRead[]>(path) });
  const revoke = useMutation({
    mutationFn: (id: number) => apiFetch<void>(`${path}/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key }),
  });
  const [label, setLabel] = useState(() => t('shortcut.defaultDevice'));
  // Shown once: afterwards only its hash exists on the server
  const [created, setCreated] = useState<TokenCreated | null>(null);
  const create = useMutation({
    mutationFn: () => apiFetch<TokenCreated>(path, { method: 'POST', body: JSON.stringify({ label }) }),
    onSuccess: (token) => {
      setCreated(token);
      void queryClient.invalidateQueries({ queryKey: key });
    },
  });
  const active = (tokens.data ?? []).filter((token) => !token.revoked_at);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate();
  };

  if (created) {
    return (
      <div className="notice key-box">
        <p role="status"><strong>{t('shortcut.created', { label: created.label })}</strong> {t('shortcut.enterIn')}</p>
        <CopyRow label={t('shortcut.url')} value={`${window.location.origin}${API_BASE_URL}/v1/habits/${habit.id}/days/today`} />
        <CopyRow label={t('shortcut.method')} value="PUT" />
        <CopyRow label={t('shortcut.header')} value={`Bearer ${created.token}`} />
        <CopyRow label={t('shortcut.jsonField')} value="true" />
        <p>{t('shortcut.after')}</p>
        <button type="button" className="button" onClick={() => setCreated(null)}>{t('shortcut.hide')}</button>
      </div>
    );
  }
  return (
    <>
      {active.length > 0 && (
        <ul className="list">
          {active.map((token) => (
            <li key={token.id} className="row wrap">
              <span className="main">
                <span className="title">{token.label}</span>
                <span className="meta">
                  {t('tokens.info', { created: format.dateTime(token.created_at), used: format.dateTime(token.last_used_at) })}
                </span>
              </span>
              <button
                type="button"
                className="button small"
                disabled={revoke.isPending}
                onClick={() => revoke.mutate(token.id)}
                aria-label={t('shortcut.revokeLabel', { label: token.label })}
              >
                {t('shortcut.revoke')}
              </button>
            </li>
          ))}
        </ul>
      )}
      {(tokens.error ?? revoke.error) && <p className="error" role="alert">{errorText(tokens.error ?? revoke.error)}</p>}
      <section className="aside" aria-labelledby="new-shortcut-heading">
        <h3 id="new-shortcut-heading">{t('tokens.new')}</h3>
        <form className="form" onSubmit={submit}>
          <label className="field">
            <span>{t('shortcut.device')}</span>
            <input value={label} maxLength={80} required onChange={(e) => setLabel(e.target.value)} />
          </label>
          {create.isError && <p className="error m-0" role="alert">{errorText(create.error)}</p>}
          <button type="submit" className="button primary" disabled={create.isPending}>{t('shortcut.create')}</button>
        </form>
      </section>
    </>
  );
}
