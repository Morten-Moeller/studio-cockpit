import { useTranslation } from 'react-i18next';
import { useMediaQuery } from '../../ui/useMediaQuery.ts';
import styles from './Briefing.module.css';
import { STEPS } from './briefingSteps.ts';
import { STEP_LABEL_KEYS } from './fieldMessages.ts';

export const STEPPER_WIDE_QUERY = '(width >= 600px)';

interface BriefingStepperProps {
  current: number;
  maxVisited: number;
  onSelect: (step: number) => void;
}

export function BriefingStepper({ current, maxVisited, onSelect }: BriefingStepperProps) {
  const { t } = useTranslation('briefing');
  const isWide = useMediaQuery(STEPPER_WIDE_QUERY);
  const currentKey = STEPS[current] ?? STEPS[0];

  if (!isWide) {
    return (
      <p className={styles.stepCompact} data-testid="briefing-step-compact">
        {t('stepper.compact', {
          step: current + 1,
          total: STEPS.length,
          name: t(STEP_LABEL_KEYS[currentKey]),
        })}
      </p>
    );
  }

  return (
    <nav aria-label={t('stepper.label')}>
      <ol className={styles.stepper} data-testid="briefing-stepper">
        {STEPS.map((step, index) => (
          <li key={step} className={styles.stepItem}>
            <button
              type="button"
              className={styles.step}
              disabled={index > maxVisited}
              aria-current={index === current ? 'step' : undefined}
              onClick={() => onSelect(index)}
              data-testid="briefing-step"
              data-step={index}
            >
              <span className={styles.stepNumber} aria-hidden="true">
                {index + 1}
              </span>
              <span>{t(STEP_LABEL_KEYS[step])}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
