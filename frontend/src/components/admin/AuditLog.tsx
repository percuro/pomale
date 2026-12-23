import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { AUDIT_KEY, useUsers } from '../../hooks/useAdmin';
import { useErrorText, useI18n } from '../../i18n/context';
import { hasMessage } from '../../i18n/core';
import { apiFetch } from '../../lib/api';
import type { AuditEvent, AuditPage, Role } from '../../lib/types';

const PAGE_SIZE = 50;

/** Details shown after the event text, e.g. "user → admin" or the key's label */
function detail(event: AuditEvent, t: ReturnType<typeof useI18n>['t']): string {
  const d = event.details;
  const parts: string[] = [];
  if (typeof d.before === 'string' && typeof d.after === 'string') {
    parts.push(`${t(`role.${d.before as Role}`)} → ${t(`role.${d.after as Role}`)}`);
  }
  if (typeof d.method === 'string') parts.push(d.method === 'oidc' ? 'OIDC' : t('admin.methodPassword'));
  if (typeof d.label === 'string') parts.push(d.label);
  if (typeof d.count === 'number') parts.push(String(d.count));
  if (d.via === 'cli') parts.push(t('audit.viaCli'));
  if (event.ip_prefix) parts.push(event.ip_prefix);
  return parts.map((part) => ` · ${part}`).join('');
}

/** Sign-ins, roles, invitations and keys, newest first, of everyone or one account. */
export function AuditLog() {
  const { t, format } = useI18n();
  const errorText = useErrorText();
  const [userId, setUserId] = useState<number | ''>('');
  const users = useUsers();
  const audit = useInfiniteQuery({
    queryKey: [...AUDIT_KEY, userId],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
      if (pageParam) params.set('before_id', String(pageParam));
      if (userId) params.set('user_id', String(userId));
      return apiFetch<AuditPage>(`/v1/admin/audit?${params}`);
    },
    initialPageParam: 0,
    getNextPageParam: (page) => page.next_before_id ?? undefined,
  });
  const events = audit.data?.pages.flatMap((page) => page.events) ?? [];
  const text = (event: AuditEvent) => {
    const key = `audit.${event.event}`;
    const params = { actor: event.actor_username ?? t('audit.nobody'), target: event.target_username ?? '' };
    // Without a target (e.g. an unknown username): drop the empty "()" instead of showing it
    return hasMessage(key) ? t(key, params).replace(' ()', '') : event.event;
  };
  const refused = (event: AuditEvent) => event.event.endsWith('failed') || event.event.endsWith('limited');
  return (
    <>
      <label className="field">
        <span>{t('admin.auditFilter')}</span>
        <select value={userId} onChange={(e) => setUserId(e.target.value ? Number(e.target.value) : '')}>
          <option value="">{t('admin.auditAll')}</option>
          {(users.data ?? []).map((user) => <option key={user.id} value={user.id}>{user.username}</option>)}
        </select>
      </label>
      {audit.isPending && <p>{t('app.loading')}</p>}
      {audit.isError && <p className="error" role="alert">{errorText(audit.error)}</p>}
      {audit.isSuccess && events.length === 0 && <p className="subtle">{t('admin.auditEmpty')}</p>}
      {events.length > 0 && (
        <ul className="list">
          {events.map((event) => (
            <li key={event.id} className={refused(event) ? 'row warn' : 'row'}>
              <span className="main">
                <span className="title">{text(event)}</span>
                <span className="meta">
                  <time dateTime={event.created_at}>{format.dateTime(event.created_at)}</time>
                  {detail(event, t)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {audit.hasNextPage && (
        <button type="button" className="button wide" disabled={audit.isFetchingNextPage} onClick={() => audit.fetchNextPage()}>
          {t('admin.auditMore')}
        </button>
      )}
    </>
  );
}
