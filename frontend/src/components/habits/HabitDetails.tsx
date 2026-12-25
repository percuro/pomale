import { useGoalSummary } from '../../hooks/useGoalSummary';
import { useGroups } from '../../hooks/useGroups';
import { useHabitAction } from '../../hooks/useHabits';
import { useDemo } from '../../hooks/useMeta';
import { useErrorText, useI18n } from '../../i18n/context';
import type { Habit } from '../../lib/types';
import { BoltIcon, PantryIcon, PencilIcon } from '../Icons';
import { SettingRow } from '../SettingRow';

/** One habit: what it is, and what can be done with it. Its days are on the other pages. */
export function HabitDetails({ habit, onStep, onArchived }: { habit: Habit; onStep: (step: 'edit' | 'shortcut') => void; onArchived: () => void }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const summary = useGoalSummary();
  const groups = useGroups();
  const action = useHabitAction();
  // The demo account is shared: nobody makes keys there
  const demo = useDemo();
  const group = groups.data?.find((one) => one.id === habit.group_id);
  return (
    <>
      <dl className="particulars">
        <dt>{t('habits.goal')}</dt>
        <dd>{summary(habit)}</dd>
        {habit.cue && <><dt>{t('habits.cueShort')}</dt><dd>{habit.cue}</dd></>}
        {group && <><dt>{t('habits.group')}</dt><dd>{group.name}</dd></>}
        {habit.reminders.length > 0 && <><dt>{t('reminders.label')}</dt><dd>{habit.reminders.join(', ')}</dd></>}
      </dl>
      <ul className="group">
        <SettingRow icon={<PencilIcon />} title={t('habits.edit')} value={t('habits.editShort')} onOpen={() => onStep('edit')} />
        {!demo && <SettingRow icon={<BoltIcon />} title={t('habits.shortcut')} value={t('habits.shortcutShort')} onOpen={() => onStep('shortcut')} />}
        <SettingRow
          icon={<PantryIcon />}
          title={t('habits.archive')}
          value={t('habits.archiveShort')}
          disabled={action.isPending}
          onAct={() => action.mutate({ type: 'archive', id: habit.id }, { onSuccess: onArchived })}
        />
      </ul>
      {action.isError && <p className="error" role="alert">{errorText(action.error)}</p>}
    </>
  );
}
