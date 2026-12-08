import { useTranslation } from 'react-i18next';
import { Button } from '../../ui/Button.tsx';
import { Dialog } from '../../ui/Dialog.tsx';
import styles from './Briefing.module.css';

interface LeaveDialogProps {
  open: boolean;
  onStay: () => void;
  onLeave: () => void;
}

export function LeaveDialog({ open, onStay, onLeave }: LeaveDialogProps) {
  const { t } = useTranslation('briefing');

  return (
    <div className={styles.leaveDialog}>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) {
            onStay();
          }
        }}
        trigger={t('leave.title')}
        title={t('leave.title')}
        description={t('leave.description')}
        footer={
          <div data-testid="briefing-leave-dialog" className={styles.actions}>
            <Button variant="primary" onClick={onStay} data-testid="briefing-leave-stay">
              {t('leave.stay')}
            </Button>
            <Button onClick={onLeave} data-testid="briefing-leave-confirm">
              {t('leave.confirm')}
            </Button>
          </div>
        }
      />
    </div>
  );
}
