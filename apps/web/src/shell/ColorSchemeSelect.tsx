import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  COLOR_SCHEMES,
  isColorScheme,
  readColorScheme,
  storeColorScheme,
  type ColorScheme,
} from './colorScheme.ts';
import styles from './PreferenceSelect.module.css';

const OPTION_KEYS: Record<ColorScheme, string> = {
  system: 'colorScheme.system',
  light: 'colorScheme.light',
  dark: 'colorScheme.dark',
};

export function ColorSchemeSelect() {
  const { t } = useTranslation('shell');
  const id = useId();
  const [scheme, setScheme] = useState(readColorScheme);

  return (
    <div className={styles.field}>
      <label htmlFor={id} className="visually-hidden">
        {t('colorScheme.label')}
      </label>
      <select
        id={id}
        className={styles.select}
        value={scheme}
        data-testid="shell-color-scheme"
        onChange={(event) => {
          const value = event.target.value;
          if (isColorScheme(value)) {
            storeColorScheme(value);
            setScheme(value);
          }
        }}
      >
        {COLOR_SCHEMES.map((option) => (
          <option key={option} value={option}>
            {t(OPTION_KEYS[option])}
          </option>
        ))}
      </select>
    </div>
  );
}
