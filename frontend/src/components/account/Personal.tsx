import { useState, type FormEvent } from 'react';
import { useUpdateAccount } from '../../hooks/useAccount';
import { useSession } from '../../hooks/useSession';
import { useErrorText, useI18n, useT } from '../../i18n/context';
import { LOCALES } from '../../i18n/core';
import { dayEndTime } from '../../lib/dates';
import type { Locale } from '../../lib/types';
import { Options } from '../Options';
import { TimezoneSelect } from './TimezoneSelect';

/** The latest day end; must match DAY_END_HOUR_MAX on the server */
const DAY_END_HOUR_MAX = 6;

function Problem({ error }: { error: unknown }) {
  const errorText = useErrorText();
  return error ? <p className="error m-0" role="alert">{errorText(error)}</p> : null;
}

export function NameForm({ onDone }: { onDone: () => void }) {
  const { me } = useSession();
  const t = useT();
  const save = useUpdateAccount();
  const [name, setName] = useState(me.display_name ?? '');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ display_name: name.trim() || null }, { onSuccess: onDone });
  };
  return (
    <form className="form" onSubmit={submit}>
      <label className="field">
        <span>{t('field.displayName')}</span>
        <input maxLength={80} value={name} autoComplete="nickname" onChange={(e) => setName(e.target.value)} />
      </label>
      <Problem error={save.error} />
      <button type="submit" className="button primary" disabled={save.isPending}>{t('common.save')}</button>
    </form>
  );
}

/** Applies at once; '' follows the browser. */
export function LanguageChoice() {
  const { me } = useSession();
  const t = useT();
  const save = useUpdateAccount();
  // What was tapped, until the server answered
  const chosen = save.isPending ? save.variables.locale : me.locale;
  return (
    <div className="form">
      <Options<Locale | ''>
        quiet
        name="language"
        label={t('account.language')}
        value={chosen ?? ''}
        options={[{ value: '', title: t('account.languageBrowser') }, ...LOCALES.map((value) => ({ value, title: t(`language.${value}`) }))]}
        onChange={(value) => save.mutate({ locale: value || null })}
      />
      <Problem error={save.error} />
    </div>
  );
}

export function TimezoneForm({ onDone }: { onDone: () => void }) {
  const { me } = useSession();
  const t = useT();
  const save = useUpdateAccount();
  const [zone, setZone] = useState(me.timezone_setting ?? '');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ timezone: zone || null }, { onSuccess: onDone });
  };
  return (
    <form className="form" onSubmit={submit}>
      <TimezoneSelect value={zone} serverDefault={me.default_timezone} onChange={setZone} />
      <Problem error={save.error} />
      <button type="submit" className="button primary" disabled={save.isPending}>{t('common.save')}</button>
    </form>
  );
}

/** When the account's day ends: midnight, or a full hour up to 06:00 for night owls. Applies at once. */
export function DayEndChoice() {
  const { me } = useSession();
  const { t } = useI18n();
  const save = useUpdateAccount();
  const chosen = save.isPending ? save.variables.day_end_hour : me.day_end_hour;
  return (
    <div className="form">
      <fieldset className="plain">
        <legend className="sr-only">{t('account.dayEnd')}</legend>
        <div className="chips">
          {Array.from({ length: DAY_END_HOUR_MAX + 1 }, (_, hour) => (
            <label key={hour} className="chip">
              <input type="radio" name="day-end" checked={(chosen ?? 0) === hour} onChange={() => save.mutate({ day_end_hour: hour })} />
              <span>{hour === 0 ? t('account.dayEndMidnight') : dayEndTime(hour)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Problem error={save.error} />
    </div>
  );
}
