import { useState, type ReactNode } from 'react';
import { Archive } from '../components/habits/Archive';
import { GroupForm, Groups } from '../components/habits/Groups';
import { HabitDetails } from '../components/habits/HabitDetails';
import { HabitForm } from '../components/habits/HabitForm';
import { HabitList } from '../components/habits/HabitList';
import { Pauses } from '../components/habits/Pauses';
import { ShortcutPanel } from '../components/habits/ShortcutPanel';
import { Sheet } from '../components/common/Sheet';
import { CalendarIcon, CheckCircleIcon, ListIcon, PantryIcon } from '../components/Icons';
import { SettingGroup, SettingRow } from '../components/SettingRow';
import { useGoalSummary } from '../hooks/useGoalSummary';
import { useGroups, usePauses } from '../hooks/useGroups';
import { useHabits } from '../hooks/useHabits';
import { useDemo } from '../hooks/useMeta';
import { useOpenSheet } from '../hooks/useOpenSheet';
import { useSession } from '../hooks/useSession';
import { useErrorText, useI18n } from '../i18n/context';
import { EXAMPLES } from '../lib/examples';
import type { Habit } from '../lib/types';

type Show = (name: string | null) => void;

/** The habits and what frames them (groups, pauses, the archive): rows here, everything else in a sheet. */
export function HabitsPage() {
  const { t } = useI18n();
  const errorText = useErrorText();
  const habits = useHabits();
  const groups = useGroups();
  const [open, show] = useOpenSheet();
  const [done, setDone] = useState('');
  const active = (habits.data ?? []).filter((habit) => !habit.archived_on);
  const archived = (habits.data ?? []).filter((habit) => habit.archived_on);
  const change: Show = (name) => {
    setDone('');
    show(name);
  };
  const close = (message = '') => {
    show(null);
    setDone(message);
  };
  return (
    <>
      <div className="page-head with-action">
        <h1>{t('habits.title')}</h1>
        <button type="button" className="button primary" onClick={() => change('new')}>{t('habits.new')}</button>
      </div>
      {done && <div className="notice ok" role="status"><p>{done}</p></div>}
      {habits.isPending && <p>{t('app.loading')}</p>}
      {habits.isError && <p className="error" role="alert">{errorText(habits.error)}</p>}
      {habits.isSuccess && active.length === 0 && <p className="says">{t('habits.empty')}</p>}
      <div className="settings">
        {habits.isSuccess && active.length === 0 && <div><Examples show={change} /></div>}
        {active.length > 0 && <div><HabitList habits={active} groups={groups.data ?? []} onOpen={(habit) => change(`habit-${habit.id}`)} /></div>}
        <div><Frame show={change} archived={archived.length} /></div>
      </div>
      {open && <OpenSheet name={open} habits={habits.data ?? []} show={change} onClose={close} />}
    </>
  );
}

/** Something to begin with, one for each way to count. A tap fills the form, nothing is created yet. */
function Examples({ show }: { show: Show }) {
  const { t } = useI18n();
  const summary = useGoalSummary();
  return (
    <SettingGroup title={t('habits.examples')}>
      {EXAMPLES.map((example) => (
        <SettingRow
          key={example.id}
          icon={<CheckCircleIcon />}
          title={t(example.name)}
          value={summary({ ...example, unit: example.unit ? t(example.unit) : null })}
          onOpen={() => show(`new-${example.id}`)}
        />
      ))}
    </SettingGroup>
  );
}

function Frame({ show, archived }: { show: Show; archived: number }) {
  const { t } = useI18n();
  const groups = useGroups();
  return (
    <SettingGroup title={t('habits.frame')}>
      <SettingRow
        icon={<ListIcon />}
        title={t('groups.title')}
        value={groups.data && (groups.data.map((group) => group.name).join(', ') || t('groups.none'))}
        onOpen={() => show('groups')}
      />
      <SettingRow icon={<CalendarIcon />} title={t('pauses.title')} value={usePauseLine()} onOpen={() => show('pauses')} />
      {archived > 0 && (
        <SettingRow icon={<PantryIcon />} title={t('habits.archived')} value={t('habits.count', { count: archived })} onOpen={() => show('archived')} />
      )}
    </SettingGroup>
  );
}

/** The pause that runs now, otherwise the next one. */
function usePauseLine(): string | undefined {
  const { today } = useSession();
  const { t, format } = useI18n();
  const { data } = usePauses();
  if (!data) return undefined;
  const ahead = data.filter((pause) => pause.end_on >= today).sort((a, b) => a.start_on.localeCompare(b.start_on));
  if (ahead.length === 0) return t('pauses.none');
  const [next] = ahead;
  return next.start_on <= today
    ? t('pauses.until', { date: format.longDate(next.end_on) })
    : format.dateRange(next.start_on, next.end_on);
}

/** The sheet of that name: new, new-<example>, groups, group-<id>, pauses, archived, habit-<id>, habit-<id>-edit, habit-<id>-shortcut. */
function OpenSheet({ name, habits, show, onClose }: { name: string; habits: Habit[]; show: Show; onClose: (message?: string) => void }) {
  const { t } = useI18n();
  const demo = useDemo();
  const summary = useGoalSummary();
  const groups = useGroups();
  const [kind, id, step] = name.split('-');
  const sheet = (row: string, title: string, children: ReactNode, more: { text?: string; fields?: boolean } = {}) => (
    // The sheet stays the same one while it goes on inside, so that it does not close and rise again
    <Sheet key={kind === 'group' ? 'groups' : [kind, id].filter(Boolean).join('-')} step={name} name={row} title={title} onClose={() => onClose()} {...more}>
      {children}
    </Sheet>
  );
  switch (kind) {
    case 'new':
      return sheet(t('habits.new'), t('habits.newQuestion'), <HabitForm example={EXAMPLES.find((one) => one.id === id)} onDone={(created) => onClose(t('habits.created', { name: created }))} />, { fields: true });
    case 'groups':
      return sheet(t('groups.title'), t('groups.question'), <Groups onEdit={(group) => show(`group-${group.id}`)} />, { text: t('groups.intro') });
    case 'group': {
      const group = groups.data?.find((one) => String(one.id) === id);
      return group ? sheet(t('groups.one'), group.name, <GroupForm group={group} onDone={() => show('groups')} />, { fields: true }) : null;
    }
    case 'pauses':
      return sheet(t('pauses.title'), t('pauses.question'), <Pauses habits={habits} />, { text: t('pauses.intro') });
    case 'archived': {
      const archived = habits.filter((habit) => habit.archived_on);
      if (archived.length === 0) return null;
      return sheet(
        t('habits.archived'),
        t('habits.archivedQuestion'),
        <Archive habits={archived} onBack={(habit) => onClose(t('habits.activeAgain', { name: habit.name }))} />,
        { text: t('habits.archivedText') },
      );
    }
    case 'habit': {
      const habit = habits.find((one) => String(one.id) === id && !one.archived_on);
      if (!habit) return null;
      const back = () => show(`habit-${habit.id}`);
      if (step === 'edit') return sheet(t('habits.edit'), habit.name, <HabitForm habit={habit} onDone={back} />, { fields: true });
      if (step === 'shortcut' && !demo) return sheet(t('habits.shortcut'), t('shortcut.title', { name: habit.name }), <ShortcutPanel habit={habit} />, { text: t('shortcut.intro') });
      return sheet(
        t('habits.one'),
        habit.name,
        <HabitDetails habit={habit} onStep={(next) => show(`habit-${habit.id}-${next}`)} onArchived={() => onClose(t('habits.archivedNow', { name: habit.name }))} />,
        { text: habit.cue ? undefined : summary(habit) },
      );
    }
    default:
      return null;
  }
}
