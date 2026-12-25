import { useI18n } from '../../i18n/context';
import { CopyField } from '../CopyField';

/** A one-time link with copy and (where the device offers it) the share sheet. */
export function ShareLink({
  intro,
  url,
  expiresAt,
  shareTitle,
  onDone,
}: {
  intro: string;
  url: string;
  expiresAt: string;
  shareTitle: string;
  onDone: () => void;
}) {
  const { t, format } = useI18n();
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  return (
    <div className="notice key-box">
      <p role="status"><strong>{intro}</strong> {t('admin.linkExpires', { date: format.dateTime(expiresAt) })}</p>
      <CopyField value={url} label={t('shortcut.url')} copy={t('common.copy')} copied={t('common.copied')}>
        {canShare && (
          <button type="button" className="button" onClick={() => navigator.share({ title: shareTitle, url }).catch(() => undefined)}>
            {t('common.share')}
          </button>
        )}
        <button type="button" className="button" onClick={onDone}>{t('admin.linkHide')}</button>
      </CopyField>
    </div>
  );
}
