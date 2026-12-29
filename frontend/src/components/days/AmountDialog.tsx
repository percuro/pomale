import { useId, useState, type FormEvent } from 'react';
import { useI18n } from '../../i18n/context';
import { amountText } from '../../lib/limits';
import { Sheet } from '../common/Sheet';
import { MinusIcon, PlusIcon } from '../Icons';

/** Set the amount of a quantity goal for one day (week view). Works offline via the queue. */
export function AmountDialog({
  habitName,
  date,
  value,
  target,
  atMost,
  unit,
  onSave,
  onClose,
}: {
  habitName: string;
  date: string;
  value: number;
  target: number;
  atMost?: boolean;
  unit: string | null;
  onSave: (value: number) => void;
  onClose: () => void;
}) {
  const { t, format } = useI18n();
  const fieldId = useId();
  const [amount, setAmount] = useState(String(value));

  const parsed = Math.max(0, Math.min(9999, Math.round(Number(amount) || 0)));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave(parsed);
    onClose();
  };

  return (
    <Sheet
      label={t('week.amountTitle', { name: habitName, date: format.longDate(date) })}
      name={t('week.amountLabel')}
      title={habitName}
      text={format.longDate(date)}
      // With a finger the buttons are quicker: no keyboard over the sheet
      fields={window.matchMedia('(pointer: fine)').matches}
      onClose={onClose}
    >
      <form className="dialog-body" onSubmit={submit}>
        <label htmlFor={fieldId}>
          {t('week.amountLabel')} ({t(...amountText({ at_most: atMost, value: parsed, target }, unit))})
        </label>
        <div className="stepper amount-stepper">
          <button type="button" className="button icon" aria-label={t('today.less', { name: habitName })} onClick={() => setAmount(String(Math.max(0, parsed - 1)))}>
            <MinusIcon />
          </button>
          <input
            id={fieldId}
            className="stepper-input"
            type="number"
            inputMode="numeric"
            min={0}
            max={9999}
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
          <button type="button" className="button icon" aria-label={t('today.more', { name: habitName })} onClick={() => setAmount(String(Math.min(9999, parsed + 1)))}>
            <PlusIcon />
          </button>
        </div>
        <div className="button-row">
          <button type="submit" className="button primary">
            {t('common.save')}
          </button>
          <button type="button" className="button" onClick={onClose}>
            {t('common.cancel')}
          </button>
        </div>
      </form>
    </Sheet>
  );
}
