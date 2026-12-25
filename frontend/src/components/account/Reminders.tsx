import type { ReminderDevice } from '../../hooks/useReminderDevice';
import { useErrorText, useI18n } from '../../i18n/context';
import { PermissionDeniedError } from '../../lib/push';

/** Turn reminders on or off for this device, send a test, and see every device that gets them. */
export function Reminders({ device: push }: { device: ReminderDevice }) {
  const { t, format } = useI18n();
  const errorText = useErrorText();
  const { state, currentId, checked, turnOn, turnOff, test, remove, devices } = push;
  const busy = !checked || turnOn.isPending || turnOff.isPending;
  const failed = [turnOn, turnOff, remove, test].find((mutation) => mutation.isError);
  return (
    <>
      <div className="form">
        <p className="m-0">
          <strong>{t('push.thisDevice')}</strong> {checked ? t(`push.state.${state}`) : t('app.loading')}
        </p>
        {state === 'ios-needs-install' && <p className="subtle m-0">{t('push.iosHint')}</p>}
        {state === 'denied' && <p className="subtle m-0">{t('push.deniedHint')}</p>}
        {failed && (
          <p className="error m-0" role="alert">
            {failed.error instanceof PermissionDeniedError ? t('push.permissionNotGiven') : errorText(failed.error)}
          </p>
        )}
        {test.isSuccess && <p className="m-0" role="status">{t('push.testSent')}</p>}
        {state === 'off' && (
          <button type="button" className="button primary" disabled={busy} onClick={() => turnOn.mutate()}>{t('push.turnOn')}</button>
        )}
        {state === 'on' && currentId != null && (
          <div className="button-row">
            <button type="button" className="button" disabled={test.isPending} onClick={() => test.mutate(currentId)}>{t('push.test')}</button>
            <button type="button" className="button" disabled={busy} onClick={() => turnOff.mutate()}>{t('push.turnOff')}</button>
          </div>
        )}
      </div>
      {devices.length > 0 && (
        <section className="aside" aria-labelledby="reminder-devices-heading">
          <h3 id="reminder-devices-heading">{t('push.devices')}</h3>
          <ul className="list" aria-labelledby="reminder-devices-heading">
            {devices.map((device) => {
              const name = device.device ?? t('account.unknownDevice');
              return (
                <li key={device.id} className="row wrap">
                  <span className="main">
                    <span className="title">{name}</span>
                    <span className="meta">
                      {device.id === currentId && `${t('account.thisDevice')} · `}
                      {device.last_error
                        ? t('push.lastError', { error: device.last_error })
                        : device.last_success_at
                          ? t('push.lastSent', { date: format.dateTime(device.last_success_at) })
                          : t('push.since', { date: format.dateTime(device.created_at) })}
                    </span>
                  </span>
                  <button
                    type="button"
                    className="button small"
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(device.id)}
                    aria-label={t('push.removeLabel', { device: name })}
                  >
                    {t('push.remove')}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
