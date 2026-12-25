import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BACKUPS_KEY, useBackups } from '../../hooks/useAdmin';
import { useErrorText, useI18n } from '../../i18n/context';
import { apiFetch } from '../../lib/api';
import type { BackupFile } from '../../lib/types';

/** Status of the built-in backups and a backup on demand. No download: admins do not see others' data. */
export function Backups() {
  const { t, format } = useI18n();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const status = useBackups();
  const now = useMutation({
    mutationFn: () => apiFetch<BackupFile>('/v1/admin/backups', { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: BACKUPS_KEY }),
  });
  const data = status.data;
  if (status.isError) return <p className="error" role="alert">{errorText(status.error)}</p>;
  if (!data) return <p>{t('app.loading')}</p>;
  return (
    <div className="form">
      {data.last_error && (
        <p className="error m-0" role="alert">{t('backups.failed', { date: format.dateTime(data.last_error_at), error: data.last_error })}</p>
      )}
      <p className="m-0">
        {data.enabled ? t('backups.daily', { time: data.time, timezone: data.timezone, days: data.keep_days }) : t('backups.off')}
      </p>
      <p className="m-0">
        {data.latest
          ? t('backups.latest', { date: format.dateTime(data.latest.created_at), size: format.bytes(data.latest.size) })
          : t('backups.none')}
        {data.count > 0 && <> · {t('backups.count', { count: data.count, size: format.bytes(data.total_size) })}</>}
      </p>
      <p className="subtle m-0">{t('backups.where', { directory: data.directory })} {t('backups.offsite')}</p>
      {now.isSuccess && <p className="m-0" role="status">{t('backups.done', { name: now.data.name })}</p>}
      {now.isError && <p className="error m-0" role="alert">{errorText(now.error)}</p>}
      <button type="button" className="button primary" disabled={now.isPending} onClick={() => now.mutate()}>{t('backups.now')}</button>
    </div>
  );
}
