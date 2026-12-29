import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Loading } from '../components/layout/Loading';
import { useMeta } from '../hooks/useMeta';
import { useSession } from '../hooks/useSession';
import { useErrorText, useI18n } from '../i18n/context';
import { apiFetch } from '../lib/api';
import { connectBody, connectRequest, declinedUrl, dropConnectRequest, type ConnectRequest } from '../lib/connect';
import { CONNECT_SCOPES } from '../lib/tokens';

/**
 * The household's overview (vorzimma) asks to act for the person here: says in words what it may
 * do, and hands it a one-time code when they agree (connect_service in the backend).
 *
 * Who agreed on JoinConnectPage a moment ago, and got their account there, is not asked a second
 * time. A link that comes along (`invite`) is for a new account; whoever is signed in has one.
 */
export function ConnectPage() {
  const { t } = useI18n();
  const errorText = useErrorText();
  const meta = useMeta();
  const { me } = useSession();
  const [request] = useState(connectRequest);
  const confirm = useMutation({
    mutationFn: (asked: ConnectRequest) =>
      apiFetch<{ redirect_to: string }>('/v1/connect', { method: 'POST', body: JSON.stringify(connectBody(asked)) }),
    onSuccess: ({ redirect_to }) => {
      dropConnectRequest();
      window.location.replace(redirect_to);
    },
  });
  const { mutate } = confirm;
  const agreed = useRef(!!request?.agreed);
  useEffect(() => {
    if (!agreed.current || !request) return;
    agreed.current = false;
    mutate(request);
  }, [mutate, request]);

  if (meta.isPending) return <Loading />;
  const home = meta.data?.vorzimma_url;
  const asked = CONNECT_SCOPES.filter((scope) => request?.scopes.includes(scope) && (scope !== 'invite' || me.role === 'admin'));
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
  if (request.agreed && !confirm.isError) return <p role="status">{t('connect.connecting')}</p>;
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
          <button
            type="button"
            className="button primary"
            // Only what stands above goes on, also when more was asked for
            onClick={() => mutate({ ...request, scopes: asked })}
            disabled={confirm.isPending || confirm.isSuccess}
          >
            {t('connect.confirm')}
          </button>
          <button type="button" className="button quiet" onClick={decline} disabled={confirm.isPending}>{t('common.cancel')}</button>
        </div>
      </div>
    </>
  );
}
