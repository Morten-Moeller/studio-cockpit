import { useTranslation } from 'react-i18next';
import { Button } from './Button.tsx';
import styles from './StateMessage.module.css';

interface ErrorStateProps {
  title: string;
  text: string;
  onRetry?: () => unknown;
  testId?: string;
  retryTestId?: string;
}

export function ErrorState({ title, text, onRetry, testId, retryTestId }: ErrorStateProps) {
  const { t } = useTranslation('ui');

  return (
    <div role="alert" className={styles.state} data-testid={testId}>
      <p className={styles.title}>{title}</p>
      <p className={styles.text}>{text}</p>
      {onRetry === undefined ? null : (
        <div className={styles.action}>
          <Button variant="primary" onClick={() => onRetry()} data-testid={retryTestId}>
            {t('retry')}
          </Button>
        </div>
      )}
    </div>
  );
}
