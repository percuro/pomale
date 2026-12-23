import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { AuditLog } from '../components/admin/AuditLog';
import { Backups } from '../components/admin/Backups';
import { InvitationDetails, InviteForm } from '../components/admin/Invitations';
import { PersonDetails } from '../components/admin/PersonDetails';
import { OnlineOnly } from '../components/common/OnlineOnly';
import { Sheet } from '../components/common/Sheet';
import { DownloadIcon, LinkIcon, ShieldIcon, UserIcon } from '../components/Icons';
import { SettingGroup, SettingRow } from '../components/SettingRow';
import { useBackups, useInvitations, useUsers } from '../hooks/useAdmin';
import { useOpenSheet } from '../hooks/useOpenSheet';
import { useSession } from '../hooks/useSession';
import { useErrorText, useI18n } from '../i18n/context';
import type { AdminUser, Invitation } from '../lib/types';

type Show = (name: string | null) => void;

export function AdminPage() {
  const { me } = useSession();
  const { t } = useI18n();
  const [open, show] = useOpenSheet();
  if (me.role !== 'admin') return <Navigate to="/" replace />;
  return (
    <>
      <div className="page-head">
        <h1>{t('admin.title')}</h1>
        <p className="subtle">{t('admin.accountsIntro')}</p>
      </div>
      <OnlineOnly>
        <div className="settings">
          <div><People show={show} /></div>
          <div>
            <OpenLinks show={show} />
            <Server show={show} />
          </div>
        </div>
        {open && <OpenSheet name={open} onClose={() => show(null)} />}
      </OnlineOnly>
    </>
  );
}

const nameOf = (user: AdminUser) => user.display_name ?? user.username;

function useInvitationName() {
  const { t } = useI18n();
  return (invitation: Invitation) =>
    invitation.purpose === 'signup'
      ? [t('admin.purposeSignup'), invitation.note].filter(Boolean).join(' – ')
      : t('admin.purposeReset', { username: invitation.target_username ?? '' });
}

function People({ show }: { show: Show }) {
  const { me } = useSession();
  const { t, format } = useI18n();
  const errorText = useErrorText();
  const users = useUsers();
  return (
    <>
      <SettingGroup
        title={t('admin.accounts')}
        action={<button type="button" className="button small quiet" onClick={() => show('invite')}>{t('admin.inviteShort')}</button>}
      >
        {(users.data ?? []).map((user) => (
          <SettingRow
            key={user.id}
            icon={<UserIcon />}
            title={user.id === me.id ? `${nameOf(user)} (${t('admin.you')})` : nameOf(user)}
            value={t('admin.accountLine', { username: user.username, seen: format.dateTime(user.last_seen_at) })}
            badge={
              !user.is_active
                ? <span className="badge">{t('admin.inactive')}</span>
                : user.role === 'admin' && <span className="badge">{t('role.admin')}</span>
            }
            onOpen={() => show(`person-${user.id}`)}
          />
        ))}
      </SettingGroup>
      {users.isPending && <p>{t('app.loading')}</p>}
      {users.isError && <p className="error" role="alert">{errorText(users.error)}</p>}
    </>
  );
}

function OpenLinks({ show }: { show: Show }) {
  const { t, format } = useI18n();
  const errorText = useErrorText();
  const invitations = useInvitations();
  const name = useInvitationName();
  if (invitations.isError) return <p className="error" role="alert">{errorText(invitations.error)}</p>;
  if (!invitations.data?.length) return null;
  return (
    <SettingGroup title={t('admin.openLinks')}>
      {invitations.data.map((invitation) => (
        <SettingRow
          key={invitation.id}
          icon={<LinkIcon />}
          title={name(invitation)}
          value={t('admin.linkExpires', { date: format.dateTime(invitation.expires_at) })}
          onOpen={() => show(`link-${invitation.id}`)}
        />
      ))}
    </SettingGroup>
  );
}

function Server({ show }: { show: Show }) {
  const { t, format } = useI18n();
  const backups = useBackups();
  const { data } = backups;
  return (
    <SettingGroup title={t('admin.server')}>
      <SettingRow
        icon={<DownloadIcon />}
        title={t('backups.title')}
        value={data && (data.latest ? t('backups.latestShort', { date: format.dateTime(data.latest.created_at) }) : t('backups.none'))}
        badge={data?.last_error && <span className="badge warn">{t('backups.failedShort')}</span>}
        onOpen={() => show('backups')}
      />
      <SettingRow icon={<ShieldIcon />} title={t('admin.audit')} value={t('admin.auditShort')} onOpen={() => show('log')} />
    </SettingGroup>
  );
}

/** The sheet of that name: invite, backups, log, person-<id>, link-<id>. Nothing for one that is gone. */
function OpenSheet({ name, onClose }: { name: string; onClose: () => void }) {
  const { t } = useI18n();
  const users = useUsers();
  const invitations = useInvitations();
  const invitationName = useInvitationName();
  const [kind, id] = name.split('-');
  const sheet = (row: string, title: string, children: ReactNode, more: { text?: string; fields?: boolean } = {}) => (
    <Sheet key={name} name={row} title={title} onClose={onClose} {...more}>{children}</Sheet>
  );
  switch (kind) {
    case 'invite':
      return sheet(t('admin.accounts'), t('admin.invite'), <InviteForm />, { text: t('admin.inviteIntro'), fields: true });
    case 'backups':
      return sheet(t('backups.title'), t('backups.question'), <Backups />);
    case 'log':
      return sheet(t('admin.audit'), t('admin.auditQuestion'), <AuditLog />, { text: t('admin.auditIntro') });
    case 'person': {
      const user = users.data?.find((one) => String(one.id) === id);
      return user ? sheet(`@${user.username}`, nameOf(user), <PersonDetails user={user} onGone={onClose} />) : null;
    }
    case 'link': {
      const invitation = invitations.data?.find((one) => String(one.id) === id);
      return invitation ? sheet(t('admin.openLink'), invitationName(invitation), <InvitationDetails invitation={invitation} onGone={onClose} />) : null;
    }
    default:
      return null;
  }
}
