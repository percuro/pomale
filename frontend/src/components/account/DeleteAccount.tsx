import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { signedOut } from '../../hooks/useMe';
import { useSession } from '../../hooks/useSession';
import { useT } from '../../i18n/context';
import { apiFetch } from '../../lib/api';
import { API_BASE_URL } from '../../lib/api-base';
import { forgetLocalSubscription } from '../../lib/push';
import { Refusal } from './Reauth';

/** The last step before the account is gone: the sheet itself asks, the button does it. */
export function DeleteAccount() {
  const { me } = useSession();
  const t = useT();
  const queryClient = useQueryClient();
  const [password, setPassword] = useState('');
  const remove = useMutation({
    mutationFn: () =>
      apiFetch<void>('/v1/account', { method: 'DELETE', body: JSON.stringify(me.has_password ? { password } : {}) }),
    onSuccess: async () => {
      await forgetLocalSubscription();
      await signedOut(queryClient);
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    remove.mutate();
  };
  return (
    <form className="form" onSubmit={submit}>
      <p className="m-0">
        <a href={`${API_BASE_URL}/v1/export.csv`} download>{t('account.exportButton')}</a>
      </p>
      {me.has_password && (
        <>
          <input type="text" name="username" autoComplete="username" value={me.username} readOnly hidden />
          <label className="field">
            <span>{t('account.deletePassword')}</span>
            <input type="password" name="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
        </>
      )}
      <Refusal error={remove.error} />
      <button type="submit" className="button primary danger" disabled={remove.isPending}>{t('account.deleteConfirm')}</button>
    </form>
  );
}
