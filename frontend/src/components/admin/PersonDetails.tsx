import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { APP_NAME } from '../../app/brand';
import { INVITATIONS_KEY, USERS_KEY } from '../../hooks/useAdmin';
import { useOidcLabel } from '../../hooks/useOidcLabel';
import { useSession } from '../../hooks/useSession';
import { useErrorText, useI18n } from '../../i18n/context';
import { apiFetch } from '../../lib/api';
import type { AdminUser, InvitationCreated, Role } from '../../lib/types';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { ShareLink } from '../common/ShareLink';
import { KeyIcon, LinkIcon, LockIcon, SlidersIcon, TrashIcon } from '../Icons';
import { SettingRow } from '../SettingRow';

/** An account: how the person gets in, and what an admin can do about it. Never their habits. */
export function PersonDetails({ user, onGone }: { user: AdminUser; onGone: () => void }) {
  const { t, format } = useI18n();
  const provider = useOidcLabel();
  const ways = [user.has_password && t('admin.methodPassword'), user.oidc_linked && provider].filter(Boolean).join(', ');
  return (
    <>
      <dl className="particulars">
        <dt>{t('admin.role')}</dt>
        <dd>{t(`role.${user.role}`)}{!user.is_active && `, ${t('admin.inactive')}`}</dd>
        <dt>{t('admin.signsIn')}</dt>
        <dd>{ways || t('admin.methodNone')}</dd>
        <dt>{t('admin.createdOn')}</dt>
        <dd>{format.dateTime(user.created_at)}</dd>
        <dt>{t('admin.lastSeen')}</dt>
        <dd>{format.dateTime(user.last_seen_at)}</dd>
      </dl>
      <PersonActions user={user} onGone={onGone} />
    </>
  );
}

type Question = 'deactivate' | 'unlink' | 'delete';

function PersonActions({ user, onGone }: { user: AdminUser; onGone: () => void }) {
  const { me } = useSession();
  const { t } = useI18n();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const provider = useOidcLabel();
  const [asked, setAsked] = useState<Question | null>(null);
  const [link, setLink] = useState<InvitationCreated | null>(null);
  const self = user.id === me.id;
  const { username } = user;
  const path = `/v1/admin/users/${user.id}`;
  const settled = {
    onSuccess: () => setAsked(null),
    onSettled: () => queryClient.invalidateQueries({ queryKey: USERS_KEY }),
  };
  const update = useMutation({
    mutationFn: (body: { role?: Role; is_active?: boolean }) =>
      apiFetch<AdminUser>(path, { method: 'PATCH', body: JSON.stringify(body) }),
    ...settled,
  });
  const unlink = useMutation({ mutationFn: () => apiFetch<void>(`${path}/oidc`, { method: 'DELETE' }), ...settled });
  const remove = useMutation({
    mutationFn: () => apiFetch<void>(path, { method: 'DELETE' }),
    ...settled,
    onSuccess: onGone,
  });
  const reset = useMutation({
    mutationFn: () => apiFetch<InvitationCreated>(`${path}/password-reset`, { method: 'POST' }),
    onSuccess: (created) => {
      setLink(created);
      void queryClient.invalidateQueries({ queryKey: INVITATIONS_KEY });
    },
  });
  const busy = [update, unlink, remove, reset].some((mutation) => mutation.isPending);
  const failed = [update, unlink, remove, reset].find((mutation) => mutation.isError);
  const error = failed ? errorText(failed.error) : null;
  const ask = (question: Question | null) => {
    [update, unlink, remove, reset].forEach((mutation) => mutation.reset());
    setAsked(question);
  };
  return (
    <>
      {link && (
        <ShareLink
          intro={t('admin.resetCreated', { username })}
          url={link.url}
          expiresAt={link.expires_at}
          shareTitle={t('admin.shareTitle', { app: APP_NAME })}
          onDone={() => setLink(null)}
        />
      )}
      {!asked && error && <p className="error" role="alert">{error}</p>}
      <ul className="group">
        {user.is_active && <SettingRow icon={<KeyIcon />} title={t('admin.resetLink')} value={t('admin.resetHint')} onAct={() => reset.mutate()} disabled={busy} />}
        <SettingRow
          icon={<SlidersIcon />}
          title={t(user.role === 'admin' ? 'admin.makeUser' : 'admin.makeAdmin')}
          onAct={() => update.mutate({ role: user.role === 'admin' ? 'user' : 'admin' })}
          disabled={busy}
        />
        {user.oidc_linked && <SettingRow icon={<LinkIcon />} title={t('admin.oidcUnlink')} onAct={() => ask('unlink')} disabled={busy} />}
        {!user.is_active && <SettingRow icon={<LockIcon />} title={t('admin.reactivate')} onAct={() => update.mutate({ is_active: true })} disabled={busy} />}
        {user.is_active && !self && <SettingRow icon={<LockIcon />} title={t('admin.deactivate')} value={t('admin.deactivateHint')} onAct={() => ask('deactivate')} disabled={busy} />}
        {!self && <SettingRow icon={<TrashIcon />} title={t('admin.deleteAccount')} danger onAct={() => ask('delete')} disabled={busy} />}
      </ul>
      <ConfirmDialog
        open={asked === 'deactivate'}
        title={t('admin.deactivateTitle', { username })}
        confirmLabel={t('admin.deactivate')}
        danger
        busy={busy}
        error={error}
        onConfirm={() => update.mutate({ is_active: false })}
        onCancel={() => ask(null)}
      >
        <p>{t('admin.deactivateText', { username })}</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={asked === 'unlink'}
        title={t('admin.oidcUnlinkTitle', { username, provider })}
        confirmLabel={t('admin.oidcUnlink')}
        danger
        busy={busy}
        error={error}
        onConfirm={() => unlink.mutate()}
        onCancel={() => ask(null)}
      >
        <p>{t('admin.oidcUnlinkText', { username, provider })}</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={asked === 'delete'}
        title={t('admin.deleteTitle', { username })}
        confirmLabel={t('admin.deleteConfirm')}
        danger
        busy={busy}
        error={error}
        onConfirm={() => remove.mutate()}
        onCancel={() => ask(null)}
      >
        <p>{t('admin.deleteText')}</p>
      </ConfirmDialog>
    </>
  );
}
