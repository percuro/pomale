import { useState } from 'react';
import { useGroupAction, usePauses } from '../../hooks/useGroups';
import { useOnline } from '../../hooks/useOnline';
import { useErrorText, useI18n } from '../../i18n/context';
import type { Day, HabitDays, Pause } from '../../lib/types';
import { CheckCircleIcon, ClockIcon, PencilIcon, SkipIcon, SlidersIcon } from '../Icons';
import { SettingRow } from '../SettingRow';
import { Sheet } from '../common/Sheet';
import { NoteForm } from './NoteForm';
import type { Paused } from './PauseNotice';

interface HabitDayProps {
  habit: HabitDays;
  day: Day;
  onPaused: (paused: Paused) => void;
  onClose: () => void;
}

/** Everything about a habit today that is not checking it off: the note, a pause for today, the way to its plan. */
export function HabitDaySheet({ habit, day, onPaused, onClose }: HabitDayProps) {
  const { t, format } = useI18n();
  const [note, setNote] = useState(false);
  const [locked, setLocked] = useState(false);
  const date = format.longDate(day.date);
  return (
    <Sheet
      step={note ? 'note' : 'menu'}
      label={note ? t('note.title', { name: habit.name, date }) : undefined}
      name={t(note ? 'today.note' : 'today.title')}
      title={habit.name}
      text={date}
      fields={note}
      locked={locked}
      onClose={onClose}
    >
      {note ? (
        <NoteForm habitId={habit.id} date={day.date} note={day.note} onBusy={setLocked} onClose={onClose} />
      ) : (
        <ul className="group">
          <SettingRow icon={<PencilIcon />} title={t('today.note')} value={day.note ?? t('today.noNote')} onOpen={() => setNote(true)} />
          {day.paused ? <Unrest habit={habit} day={day} onClose={onClose} /> : canRest(habit, day) && <Rest habit={habit} day={day} onPaused={onPaused} onClose={onClose} />}
          <SettingRow icon={<SlidersIcon />} title={t('today.edit')} value={t('habits.editShort')} to={`/habits?open=habit-${habit.id}-edit`} />
        </ul>
      )}
    </Sheet>
  );
}

/** A goal by the week leaves the day open anyway, and what is begun or done needs no pause. */
function canRest(habit: HabitDays, day: Day): boolean {
  return habit.goal_type !== 'weekly_count' && day.planned && (Boolean(day.at_most) || (!day.done && !day.value));
}

function Rest({ habit, day, onPaused, onClose }: HabitDayProps) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const online = useOnline();
  const action = useGroupAction();
  const rest = async () => {
    try {
      const pause = (await action.mutateAsync({ type: 'createPause', body: { habit_id: habit.id, start_on: day.date, end_on: day.date, reason: null } })) as Pause;
      onPaused({ id: pause.id, text: t('today.rested', { name: habit.name }) });
      onClose();
    } catch {
      // action.error is shown in the row
    }
  };
  return (
    <SettingRow
      icon={<SkipIcon />}
      title={t('today.rest')}
      value={action.isError ? <span className="error" role="alert">{errorText(action.error)}</span> : t(online ? 'today.restHint' : 'today.needsConnection')}
      disabled={!online || action.isPending}
      onAct={() => void rest()}
    />
  );
}

function Unrest({ habit, day, onClose }: Omit<HabitDayProps, 'onPaused'>) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const online = useOnline();
  const action = useGroupAction();
  const pauses = usePauses();
  const only = pauses.data?.find((pause) => pause.habit_id === habit.id && pause.start_on === day.date && pause.end_on === day.date);
  if (!only) return <SettingRow icon={<ClockIcon />} title={t('pauses.title')} value={t('today.pausedLonger')} to="/habits?open=pauses" />;
  return (
    <SettingRow
      icon={<CheckCircleIcon />}
      title={t('today.unrest')}
      value={action.isError ? <span className="error" role="alert">{errorText(action.error)}</span> : t(online ? 'today.unrestHint' : 'today.needsConnection')}
      disabled={!online || action.isPending}
      onAct={() => action.mutate({ type: 'deletePause', id: only.id }, { onSuccess: onClose })}
    />
  );
}
