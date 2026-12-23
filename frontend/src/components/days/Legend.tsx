import { useI18n } from '../../i18n/context';
import type { DayState } from '../../lib/types';
import type { Patch } from '../../lib/weave';
import { Weave } from './Weave';

const KEYS: { state: DayState; patch: Patch }[] = [
  { state: 'done', patch: { share: 1, ground: 'warp' } },
  { state: 'partial', patch: { share: 0.5, ground: 'warp' } },
  { state: 'open', patch: { share: 0, ground: 'warp' } },
  { state: 'paused', patch: { share: 0, ground: 'paused' } },
  { state: 'not_planned', patch: { share: 0, ground: 'none' } },
];

/** How the cloth is read. For the eyes only: every day also says its state in words. */
export function Legend() {
  const { t } = useI18n();
  return (
    <ul className="cloth-key" aria-hidden="true">
      {KEYS.map(({ state, patch }) => (
        <li key={state}><Weave habitId={0} color={null} rows={[[patch]]} />{t(`state.${state}`)}</li>
      ))}
    </ul>
  );
}
