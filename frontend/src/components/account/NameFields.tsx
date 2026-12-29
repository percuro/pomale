import { useT } from '../../i18n/context';

/** Username and display name of a new account. */
export function NameFields({
  username,
  displayName,
  onUsername,
  onDisplayName,
}: {
  username: string;
  displayName: string;
  onUsername: (value: string) => void;
  onDisplayName: (value: string) => void;
}) {
  const t = useT();
  return (
    <>
      <label className="field">
        <span>{t('field.username')}</span>
        <input
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          minLength={3}
          maxLength={32}
          pattern="[A-Za-z0-9._\-]{3,32}"
          aria-describedby="username-hint"
          value={username}
          onChange={(e) => onUsername(e.target.value)}
        />
        <small id="username-hint" className="subtle">{t('field.usernameHint')}</small>
      </label>
      <label className="field">
        <span>{t('field.displayName')}</span>
        <input name="name" autoComplete="nickname" maxLength={80} value={displayName} onChange={(e) => onDisplayName(e.target.value)} />
      </label>
    </>
  );
}
