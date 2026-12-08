import {
  Toast,
  ToastAction,
  ToastDescription,
  ToastRegion as SdkToastRegion,
  ToastTitle,
} from '@ui-sdk/react/toast';
import { useTranslation } from 'react-i18next';
import { buttonClassName } from './Button.tsx';
import { classNames } from './classNames.ts';
import { toaster } from './toast.ts';
import styles from './ToastRegion.module.css';

export function ToastRegion() {
  const { t } = useTranslation('ui');

  return (
    <SdkToastRegion
      toaster={toaster}
      side="bottom"
      align="end"
      shortcut="F6"
      aria-label={t('toastRegion')}
      pendingAnnouncement={t('pending')}
      className={classNames(styles.region)}
      data-testid="ui-toast-region"
    >
      {(item) => (
        <Toast className={classNames(styles.toast)} data-testid="ui-toast">
          <div className={styles.text}>
            <ToastTitle className={classNames(styles.title)} />
            <ToastDescription className={classNames(styles.description)} />
          </div>
          {item.action === undefined ? null : (
            <ToastAction className={buttonClassName('secondary')} data-testid="ui-toast-undo">
              {t('undo')}
            </ToastAction>
          )}
        </Toast>
      )}
    </SdkToastRegion>
  );
}
