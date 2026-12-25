import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ME_KEY } from '../../hooks/useMe';
import { useSession } from '../../hooks/useSession';
import { SESSIONS_KEY } from '../../hooks/useSessions';
import { useT } from '../../i18n/context';
import { apiFetch } from '../../lib/api';
import { NewPasswordFields } from './NewPasswordFields';
import { Refusal } from './Reauth';

/** Change the password, or set the first one. */
export function PasswordForm({ onDone }: { onDone: () => void }) {
  const { me } = useSession();
  const t = useT();
  const queryClient = useQueryClient();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const change = useMutation({
    mutationFn: () =>
      apiFetch<void>('/v1/account/password', {
        method: 'POST',
        body: JSON.stringify(
          me.has_password ? { current_password: current, new_password: password } : { new_password: password },
        ),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ME_KEY });
      void queryClient.invalidateQueries({ queryKey: SESSIONS_KEY });
      onDone();
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (password === confirm) change.mutate();
  };
  return (
    <form className="form" onSubmit={submit}>
      {/* Lets password managers know which account this is */}
      <input type="text" name="username" autoComplete="username" value={me.username} readOnly hidden />
      {me.has_password && (
        <label className="field">
          <span>{t('account.currentPassword')}</span>
          <input
            type="password"
            name="current-password"
            autoComplete="current-password"
            data-first
            required
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </label>
      )}
      <NewPasswordFields password={password} confirm={confirm} onPassword={setPassword} onConfirm={setConfirm} />
      <Refusal error={change.error} />
      <button type="submit" className="button primary" disabled={change.isPending || (confirm.length > 0 && password !== confirm)}>
        {me.has_password ? t('account.changePassword') : t('account.setPassword')}
      </button>
    </form>
  );
}
