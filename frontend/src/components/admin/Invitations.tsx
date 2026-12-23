import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { APP_NAME } from '../../app/brand';
import { INVITATIONS_KEY } from '../../hooks/useAdmin';
import { useErrorText, useI18n } from '../../i18n/context';
import { apiFetch } from '../../lib/api';
import type { Invitation, InvitationCreated, Role } from '../../lib/types';
import { ShareLink } from '../common/ShareLink';

/** Creates a link that opens one account, once; the admin passes it on. */
export function InviteForm() {
  const { t } = useI18n();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const [role, setRole] = useState<Role>('user');
  const [note, setNote] = useState('');
  // Shown once: afterwards only its hash exists on the server
  const [created, setCreated] = useState<InvitationCreated | null>(null);
  const create = useMutation({
    mutationFn: () =>
      apiFetch<InvitationCreated>('/v1/admin/invitations', {
        method: 'POST',
        body: JSON.stringify({ role, note: note.trim() || null }),
      }),
    onSuccess: (link) => {
      setCreated(link);
      setNote('');
      setRole('user');
      void queryClient.invalidateQueries({ queryKey: INVITATIONS_KEY });
    },
  });
  if (created) {
    return (
      <ShareLink
        intro={t('admin.inviteCreated')}
        url={created.url}
        expiresAt={created.expires_at}
        shareTitle={t('admin.shareTitle', { app: APP_NAME })}
        onDone={() => setCreated(null)}
      />
    );
  }
  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate();
  };
  return (
    <form className="form" onSubmit={submit}>
      <label className="field">
        <span>{t('admin.note')}</span>
        <input maxLength={80} value={note} placeholder={t('admin.notePlaceholder')} onChange={(e) => setNote(e.target.value)} />
      </label>
      <label className="field">
        <span>{t('admin.role')}</span>
        <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
          <option value="user">{t('role.user')}</option>
          <option value="admin">{t('role.admin')}</option>
        </select>
      </label>
      {create.isError && <p className="error m-0" role="alert">{errorText(create.error)}</p>}
      <button type="submit" className="button primary" disabled={create.isPending}>{t('admin.createInvite')}</button>
    </form>
  );
}

/** A link that still works: for whom, until when, and taking it back. */
export function InvitationDetails({ invitation, onGone }: { invitation: Invitation; onGone: () => void }) {
  const { t, format } = useI18n();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const revoke = useMutation({
    mutationFn: () => apiFetch<void>(`/v1/admin/invitations/${invitation.id}`, { method: 'DELETE' }),
    onSuccess: onGone,
    onSettled: () => queryClient.invalidateQueries({ queryKey: INVITATIONS_KEY }),
  });
  return (
    <>
      <dl className="particulars">
        <dt>{t('admin.role')}</dt>
        <dd>{t(`role.${invitation.role ?? 'user'}`)}</dd>
        <dt>{t('admin.validUntil')}</dt>
        <dd>{format.dateTime(invitation.expires_at)}</dd>
        <dt>{t('admin.createdBy')}</dt>
        <dd>{invitation.created_by_username ?? '—'}</dd>
      </dl>
      {revoke.isError && <p className="error" role="alert">{errorText(revoke.error)}</p>}
      <button type="button" className="button danger wide" disabled={revoke.isPending} onClick={() => revoke.mutate()}>{t('admin.revoke')}</button>
    </>
  );
}
