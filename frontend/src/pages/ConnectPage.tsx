import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Loading } from '../components/layout/Loading';
import { useMeta } from '../hooks/useMeta';
import { useErrorText, useI18n } from '../i18n/context';
import { apiFetch } from '../lib/api';
import { connectRequest, declinedUrl, dropConnectRequest } from '../lib/connect';
import { TOKEN_SCOPES } from '../lib/tokens';

/**
 * The household's overview (vorzimma) asks to act for the person here: says in words what it may
 * do, and hands it a one-time code when they agree (connect_service in the backend).
 */
export function ConnectPage() {
  const { t } = useI18n();
  const errorText = useErrorText();
  const meta = useMeta();
  const [request] = useState(connectRequest);
  const confirm = useMutation({
    mutationFn: () => apiFetch<{ redirect_to: string }>('/v1/connect', { method: 'POST', body: JSON.stringify(request) }),
    onSuccess: ({ redirect_to }) => {
      dropConnectRequest();
      window.location.replace(redirect_to);
    },
  });

  if (meta.isPending) return <Loading />;
  const home = meta.data?.vorzimma_url;
  const asked = TOKEN_SCOPES.filter((scope) => request?.scopes.includes(scope));
  if (!home || !request || !asked.length) {
    return (
      <>
        <div className="page-head"><h1>{t('connect.title')}</h1></div>
        <p>{home ? t('connect.startThere') : t('connect.off')}</p>
        {home
          ? <a className="button primary" href={home}>{t('connect.open')}</a>
          : <Link className="button" to="/">{t('connect.toStart')}</Link>}
      </>
    );
  }
  const decline = () => {
    dropConnectRequest();
    window.location.replace(declinedUrl(home, request.state));
  };
  return (
    <>
      <div className="page-head"><h1>{t('connect.title')}</h1></div>
      <div className="card form">
        <p className="m-0">{t('connect.intro', { host: new URL(home).host })}</p>
        <ul className="m-0">{asked.map((scope) => <li key={scope}>{t(`connect.may.${scope}`)}</li>)}</ul>
        <p className="subtle m-0">{t('connect.notMore')}</p>
        {confirm.isError && <p className="error m-0" role="alert">{errorText(confirm.error)}</p>}
        <div className="button-row">
          <button type="button" className="button primary" onClick={() => confirm.mutate()} disabled={confirm.isPending || confirm.isSuccess}>
            {t('connect.confirm')}
          </button>
          <button type="button" className="button quiet" onClick={decline} disabled={confirm.isPending}>{t('common.cancel')}</button>
        </div>
      </div>
    </>
  );
}
