import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useGroupAction } from '../../hooks/useGroups';
import { useOnline } from '../../hooks/useOnline';
import { useSession } from '../../hooks/useSession';
import { useErrorText, useI18n } from '../../i18n/context';
import { addDays } from '../../lib/dates';
import type { Pause } from '../../lib/types';
import type { Paused } from './PauseNotice';

const DISMISSED_KEY = 'pomale.welcome';
/** The longest pause the server takes */
const LONGEST = 366;

function dismissedFor(userId: number): string | null {
  try {
    return window.localStorage.getItem(`${DISMISSED_KEY}.${userId}`);
  } catch {
    return null;
  }
}

/**
 * After days without an entry: no count of what was missed, only what would help now. The days can become
 * a pause (they then count for nothing), the plan can shrink, or everything stays as it is.
 */
export function WelcomeBack({ since, onPaused }: { since: string; onPaused: (paused: Paused) => void }) {
  const { me, today } = useSession();
  const { t, format } = useI18n();
  const errorText = useErrorText();
  const online = useOnline();
  const action = useGroupAction();
  const [dismissed, setDismissed] = useState(() => dismissedFor(me.id));
  if (dismissed === since) return null;

  const keep = () => {
    try {
      window.localStorage.setItem(`${DISMISSED_KEY}.${me.id}`, since);
    } catch {
      // Without storage it asks again next time
    }
    setDismissed(since);
  };
  const pause = async () => {
    const yesterday = addDays(today, -1);
    const earliest = addDays(yesterday, 1 - LONGEST);
    try {
      const made = (await action.mutateAsync({
        type: 'createPause',
        body: { habit_id: null, start_on: since < earliest ? earliest : since, end_on: yesterday, reason: null },
      })) as Pause;
      onPaused({ id: made.id, text: t('welcome.paused') });
    } catch {
      // action.error is shown below
    }
  };

  return (
    <section className="card welcome" aria-labelledby="welcome-heading">
      <h2 id="welcome-heading">{t('welcome.title')}</h2>
      <p>{t('welcome.text', { date: format.longDate(since) })}</p>
      {action.isError && <p className="error" role="alert">{errorText(action.error)}</p>}
      <div className="button-row">
        <button type="button" className="button" disabled={!online || action.isPending} onClick={() => void pause()}>{t('welcome.pause')}</button>
        <Link to="/habits" className="button">{t('welcome.less')}</Link>
        <button type="button" className="button" onClick={keep}>{t('welcome.keep')}</button>
      </div>
    </section>
  );
}
