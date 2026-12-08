import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './Briefing.module.css';
import { fieldId, fieldKey } from './BriefingField.tsx';
import type { FieldName } from './briefingSteps.ts';

export interface SummaryItem {
  key: string;
  field: FieldName | undefined;
  text: string;
}

interface ErrorSummaryProps {
  items: readonly SummaryItem[];
  focusCount: number;
  onSelect: (field: FieldName) => void;
}

export function ErrorSummary({ items, focusCount, onSelect }: ErrorSummaryProps) {
  const { t } = useTranslation('briefing');
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusCount > 0) {
      boxRef.current?.focus();
    }
  }, [focusCount]);

  return (
    <div
      ref={boxRef}
      tabIndex={-1}
      role="group"
      aria-labelledby="briefing-error-summary-title"
      className={styles.summary}
      data-testid="briefing-error-summary"
    >
      <h3 id="briefing-error-summary-title" className={styles.summaryTitle}>
        {t('summary.title', { count: items.length })}
      </h3>
      <ul className={styles.summaryList}>
        {items.map((item) => {
          const { field } = item;
          return (
            <li key={item.key}>
              {field === undefined ? (
                item.text
              ) : (
                <a
                  href={`#${fieldId(field)}`}
                  className={styles.summaryLink}
                  data-testid="briefing-error-summary-link"
                  data-field={fieldKey(field)}
                  onClick={(event) => {
                    event.preventDefault();
                    onSelect(field);
                  }}
                >
                  {item.text}
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
