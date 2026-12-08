import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { changeLanguage, isLanguage, LANGUAGES, type Language } from '../i18n/i18n.ts';
import styles from './PreferenceSelect.module.css';

const OPTION_KEYS: Record<Language, string> = {
  de: 'language.de',
  en: 'language.en',
};

export function LanguageSelect() {
  const { t, i18n } = useTranslation('shell');
  const id = useId();

  return (
    <div className={styles.field}>
      <label htmlFor={id} className="visually-hidden">
        {t('language.label')}
      </label>
      <select
        id={id}
        className={styles.select}
        value={i18n.language}
        data-testid="shell-language"
        onChange={(event) => {
          const language = event.target.value;
          if (isLanguage(language)) {
            void changeLanguage(i18n, language);
          }
        }}
      >
        {LANGUAGES.map((language) => (
          <option key={language} value={language} lang={language}>
            {t(OPTION_KEYS[language])}
          </option>
        ))}
      </select>
    </div>
  );
}
