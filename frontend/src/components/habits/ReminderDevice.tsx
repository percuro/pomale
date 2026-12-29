import { Link } from 'react-router-dom';
import { useReminderDevice } from '../../hooks/useReminderDevice';
import { useErrorText, useT } from '../../i18n/context';
import { PermissionDeniedError } from '../../lib/push';

/**
 * A time without a device that rings is of no use: as long as no device gets reminders, this one is turned
 * on right here, where the time was chosen.
 */
export function ReminderDevice() {
  const t = useT();
  const errorText = useErrorText();
  const { checked, state, devices, listed, turnOn } = useReminderDevice();
  if (turnOn.isSuccess) return <p className="subtle" role="status">{t('push.state.on')}</p>;
  if (!checked || !listed || devices.length > 0) return null;
  return (
    <>
      <p className="subtle">
        {t('reminders.noDevice')}{' '}
        {state === 'ios-needs-install' && t('push.iosHint')}
        {state === 'denied' && t('push.deniedHint')}
        {state === 'unsupported' && <Link to="/account?open=reminders">{t('reminders.toAccount')}</Link>}
      </p>
      {turnOn.isError && (
        <p className="error" role="alert">
          {turnOn.error instanceof PermissionDeniedError ? t('push.permissionNotGiven') : errorText(turnOn.error)}
        </p>
      )}
      {state === 'off' && (
        <div className="button-row">
          <button type="button" className="button" disabled={turnOn.isPending} onClick={() => turnOn.mutate()}>{t('push.turnOn')}</button>
        </div>
      )}
    </>
  );
}
