import { useEffect, useRef } from 'react';
import { useGroupAction } from '../../hooks/useGroups';
import { useErrorText, useT } from '../../i18n/context';

/** A pause that was just entered from Today, and what to say about it. */
export interface Paused {
  id: number;
  text: string;
}

/** Says that the pause is entered and takes it back with one tap. */
export function PauseNotice({ paused, onGone }: { paused: Paused; onGone: () => void }) {
  const t = useT();
  const errorText = useErrorText();
  const action = useGroupAction();
  const box = useRef<HTMLDivElement>(null);
  // What was tapped has moved or gone
  useEffect(() => box.current?.focus(), [paused.id]);
  return (
    <div className="notice ok" role="status" tabIndex={-1} ref={box}>
      <p>{action.isError ? errorText(action.error) : paused.text}</p>
      <button type="button" className="button small" disabled={action.isPending} onClick={() => action.mutate({ type: 'deletePause', id: paused.id }, { onSuccess: onGone })}>
        {t('today.undo')}
      </button>
    </div>
  );
}
