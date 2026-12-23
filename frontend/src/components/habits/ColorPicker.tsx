import { useId } from 'react';
import { useT } from '../../i18n/context';
import { colorStyle } from '../../lib/habit-style';
import { HABIT_COLORS, type HabitColor } from '../../lib/types';

/** Radio group of the fixed palette; every option is named, the colour is only a hint. */
export function ColorPicker({ value, onChange }: { value: HabitColor | null; onChange: (color: HabitColor | null) => void }) {
  const t = useT();
  const name = useId();
  return (
    <fieldset className="plain">
      <legend>{t('habits.color')}</legend>
      <div className="chips">
        {[null, ...HABIT_COLORS].map((color) => (
          <label key={color ?? 'none'} className="chip">
            <input type="radio" name={name} checked={value === color} onChange={() => onChange(color)} />
            <span className="yarn-swatch" style={colorStyle(color)} />
            <span>{t(color ? `habits.color.${color}` : 'habits.color.none')}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
