import { useState, type FormEvent } from 'react';
import { useGroupAction, useGroups } from '../../hooks/useGroups';
import { useErrorText, useI18n } from '../../i18n/context';
import type { Group } from '../../lib/types';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { ArrowDownIcon, ArrowUpIcon, PencilIcon } from '../Icons';

/** The sections of a day, in their order; a new one goes to the end. */
export function Groups({ onEdit }: { onEdit: (group: Group) => void }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const groups = useGroups();
  const action = useGroupAction();
  const [name, setName] = useState('');
  const list = groups.data ?? [];
  const add = (event: FormEvent) => {
    event.preventDefault();
    action.mutate({ type: 'createGroup', name }, { onSuccess: () => setName('') });
  };
  const move = (index: number, delta: number) => {
    const ids = list.map((group) => group.id);
    [ids[index], ids[index + delta]] = [ids[index + delta], ids[index]];
    action.mutate({ type: 'orderGroups', ids });
  };
  return (
    <>
      {groups.isSuccess && list.length === 0 && <p className="subtle m-0">{t('groups.empty')}</p>}
      {list.length > 0 && (
        <ul className="list">
          {list.map((group, index) => (
            <li key={group.id} className="row">
              <span className="main"><span className="title">{group.name}</span></span>
              <button type="button" className="icon-button" disabled={index === 0} onClick={() => move(index, -1)} aria-label={t('groups.moveUp', { name: group.name })}>
                <ArrowUpIcon />
              </button>
              <button type="button" className="icon-button" disabled={index === list.length - 1} onClick={() => move(index, 1)} aria-label={t('groups.moveDown', { name: group.name })}>
                <ArrowDownIcon />
              </button>
              <button type="button" className="icon-button" onClick={() => onEdit(group)} aria-label={t('groups.editLabel', { name: group.name })}>
                <PencilIcon />
              </button>
            </li>
          ))}
        </ul>
      )}
      <section className="aside" aria-labelledby="new-group-heading">
        <h3 id="new-group-heading">{t('groups.new')}</h3>
        <form className="form" onSubmit={add}>
          <label className="field">
            <span>{t('habits.name')}</span>
            <input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          {action.isError && <p className="error m-0" role="alert">{errorText(action.error)}</p>}
          <button type="submit" className="button primary" disabled={action.isPending}>{t('groups.add')}</button>
        </form>
      </section>
    </>
  );
}

/** One group: its name, and at the very end taking it away. */
export function GroupForm({ group, onDone }: { group: Group; onDone: () => void }) {
  const { t } = useI18n();
  const errorText = useErrorText();
  const rename = useGroupAction();
  const remove = useGroupAction();
  const [name, setName] = useState(group.name);
  const [asked, setAsked] = useState(false);
  const save = (event: FormEvent) => {
    event.preventDefault();
    rename.mutate({ type: 'renameGroup', id: group.id, name }, { onSuccess: onDone });
  };
  return (
    <>
      <form className="form" onSubmit={save}>
        <label className="field">
          <span>{t('habits.name')}</span>
          <input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        {rename.isError && <p className="error m-0" role="alert">{errorText(rename.error)}</p>}
        <button type="submit" className="button primary" disabled={rename.isPending}>{t('common.save')}</button>
      </form>
      <button type="button" className="button danger wide" onClick={() => setAsked(true)}>{t('groups.deleteThis')}</button>
      <ConfirmDialog
        open={asked}
        title={t('groups.deleteTitle', { name: group.name })}
        confirmLabel={t('groups.delete')}
        danger
        busy={remove.isPending}
        error={remove.isError ? errorText(remove.error) : null}
        onCancel={() => setAsked(false)}
        onConfirm={() => remove.mutate({ type: 'deleteGroup', id: group.id }, { onSuccess: onDone })}
      >
        <p>{t('groups.deleteText')}</p>
      </ConfirmDialog>
    </>
  );
}
