import { useI18n } from '../../i18n/context';
import { ShareLink as PassLink } from '../ShareLink';

/** A one-time link: pass it on from the phone, copy it or show it as a QR code, with its validity. */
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
  const words = {
    share: t('common.link.share'),
    copy: t('common.link.copy'),
    copied: t('common.link.copied'),
    code: t('common.link.code'),
    hideCode: t('common.link.hideCode'),
    codeHint: t('common.link.codeHint'),
  };
  return (
    <div className="notice key-box">
      <p role="status"><strong>{intro}</strong> {t('admin.linkExpires', { date: format.dateTime(expiresAt) })}</p>
      <PassLink url={url} label={t('shortcut.url')} title={shareTitle} words={words}>
        <button type="button" className="button" onClick={onDone}>{t('admin.linkHide')}</button>
      </PassLink>
    </div>
  );
}
