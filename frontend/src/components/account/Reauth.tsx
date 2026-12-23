import { useOidcLabel } from '../../hooks/useOidcLabel';
import { useErrorText, useI18n } from '../../i18n/context';
import { ApiError } from '../../lib/api';
import { OidcButton } from './OidcButton';

/** Offered when the API answers auth.reauth_required; comes back to /account#reauth=ok */
function ReauthPrompt() {
  const { t } = useI18n();
  return (
    <div className="form">
      <p className="m-0" role="alert">{t('account.reauthNeeded', { provider: useOidcLabel() })}</p>
      <OidcButton
        action="confirm"
        path="/v1/auth/oidc/start"
        body={() => ({ purpose: 'reauth', return_to: '/account' })}
        primary
      />
    </div>
  );
}

/**
 * Why a change to the account did not work. Accounts without a password need a fresh sign-in at the
 * provider before some changes: then the way there instead.
 */
export function Refusal({ error }: { error: unknown }) {
  const errorText = useErrorText();
  if (!error) return null;
  if (error instanceof ApiError && error.code === 'auth.reauth_required') return <ReauthPrompt />;
  return <p className="error m-0" role="alert">{errorText(error)}</p>;
}
