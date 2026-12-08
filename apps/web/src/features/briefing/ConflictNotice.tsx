import { useTranslation } from 'react-i18next';
import { Button } from '../../ui/Button.tsx';
import styles from './Briefing.module.css';

interface ConflictNoticeProps {
  isReady: boolean;
  onLoad: () => void;
  onKeep: () => void;
}

export function ConflictNotice({ isReady, onLoad, onKeep }: ConflictNoticeProps) {
  const { t } = useTranslation('briefing');

  return (
    <div role="alert" className={styles.notice} data-testid="briefing-conflict">
      <p className={styles.noticeText}>{t('conflict.text')}</p>
      <div className={styles.actions}>
        <Button
          variant="primary"
          disabled={!isReady}
          onClick={onLoad}
          data-testid="briefing-conflict-load"
        >
          {t('conflict.load')}
        </Button>
        <Button disabled={!isReady} onClick={onKeep} data-testid="briefing-conflict-keep">
          {t('conflict.keep')}
        </Button>
      </div>
    </div>
  );
}
