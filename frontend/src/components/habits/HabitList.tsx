import { useState, type ReactNode } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useGoalSummary } from '../../hooks/useGoalSummary';
import { useHabitAction } from '../../hooks/useHabits';
import { useErrorText, useI18n, useT } from '../../i18n/context';
import type { Group, Habit } from '../../lib/types';
import { ArrowDownIcon, ArrowUpIcon, GripIcon } from '../Icons';
import { SettingGroup, SettingRow } from '../SettingRow';
import { Swatch } from './Swatch';

/** The active habits: a row leads to one of them, "Sort" turns the rows into ones that can be moved. */
export function HabitList({ habits, groups, onOpen }: { habits: Habit[]; groups: Group[]; onOpen: (habit: Habit) => void }) {
  const { t } = useI18n();
  const [sorting, setSorting] = useState(false);
  const summary = useGoalSummary();
  const groupName = (habit: Habit) => groups.find((group) => group.id === habit.group_id)?.name;
  const action = habits.length > 1 && (
    <button type="button" className="button small quiet" aria-pressed={sorting} onClick={() => setSorting(!sorting)}>
      {t(sorting ? 'habits.sortDone' : 'habits.sort')}
    </button>
  );
  if (sorting && habits.length > 1) return <Sortable habits={habits} action={action} />;
  return (
    <SettingGroup title={t('habits.active')} action={action}>
      {habits.map((habit) => (
        <SettingRow
          key={habit.id}
          icon={<Swatch habit={habit} />}
          title={habit.name}
          value={[summary(habit), groupName(habit), habit.cue, habit.reminders.join(', ')].filter(Boolean).join(' · ')}
          onOpen={() => onOpen(habit)}
        />
      ))}
    </SettingGroup>
  );
}

function Sortable({ habits, action }: { habits: Habit[]; action: ReactNode }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const order = useHabitAction();
  // The order shown while a new one is being saved, so that the list does not jump back
  const [pending, setPending] = useState<number[] | null>(null);
  const shown = pending
    ? pending.map((id) => habits.find((habit) => habit.id === id)).filter((habit): habit is Habit => Boolean(habit))
    : habits;
  const ids = shown.map((habit) => habit.id);

  const save = (next: number[]) => {
    setPending(next);
    order.mutate(
      { type: 'order', items: next.map((id) => ({ id, group_id: habits.find((habit) => habit.id === id)?.group_id ?? null })) },
      { onSettled: () => setPending(null) },
    );
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const name = (id: string | number) => shown.find((habit) => habit.id === Number(id))?.name ?? '';
  const place = (id: string | number) => ({ position: ids.indexOf(Number(id)) + 1, total: ids.length });
  const announcements: Announcements = {
    onDragStart: ({ active }) => t('habits.dnd.picked', { name: name(active.id) }),
    onDragOver: ({ active, over }) => (over ? t('habits.dnd.moved', { name: name(active.id), ...place(over.id) }) : undefined),
    onDragEnd: ({ active, over }) => (over ? t('habits.dnd.dropped', { name: name(active.id), ...place(over.id) }) : undefined),
    onDragCancel: ({ active }) => t('habits.dnd.cancelled', { name: name(active.id) }),
  };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) save(arrayMove(ids, ids.indexOf(Number(active.id)), ids.indexOf(Number(over.id))));
  };

  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onDragEnd}
        accessibility={{ announcements, screenReaderInstructions: { draggable: t('habits.dnd.instructions') } }}
      >
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <SettingGroup title={t('habits.active')} action={action}>
            {shown.map((habit, index) => (
              <SortableRow
                key={habit.id}
                habit={habit}
                onUp={index > 0 ? () => save(arrayMove(ids, index, index - 1)) : undefined}
                onDown={index < ids.length - 1 ? () => save(arrayMove(ids, index, index + 1)) : undefined}
              />
            ))}
          </SettingGroup>
        </SortableContext>
      </DndContext>
      <p className="hint">{t('habits.sortHint')}</p>
      {order.isError && <p className="error" role="alert">{errorText(order.error)}</p>}
    </>
  );
}

function SortableRow({ habit, onUp, onDown }: { habit: Habit; onUp?: () => void; onDown?: () => void }) {
  const t = useT();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: habit.id });
  return (
    <li ref={setNodeRef} className={isDragging ? 'is-dragging' : undefined} style={{ transform: CSS.Transform.toString(transform), transition }}>
      <div className="row sortable">
        <button type="button" className="icon-button drag-handle" aria-label={t('habits.dragHandle', { name: habit.name })} {...attributes} {...listeners}>
          <GripIcon />
        </button>
        <span className="row-icon"><Swatch habit={habit} /></span>
        <span className="main"><span className="title">{habit.name}</span></span>
        <button type="button" className="icon-button" disabled={!onUp} onClick={onUp} aria-label={t('habits.moveUp', { name: habit.name })}>
          <ArrowUpIcon />
        </button>
        <button type="button" className="icon-button" disabled={!onDown} onClick={onDown} aria-label={t('habits.moveDown', { name: habit.name })}>
          <ArrowDownIcon />
        </button>
      </div>
    </li>
  );
}
