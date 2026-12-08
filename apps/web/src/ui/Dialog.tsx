import {
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  Dialog as SdkDialog,
} from '@ui-sdk/react/dialog';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { buttonClassName } from './Button.tsx';
import { classNames } from './classNames.ts';
import { CloseIcon } from './CloseIcon.tsx';
import styles from './Dialog.module.css';

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactNode;
  triggerTestId?: string;
  title: string;
  description?: string;
  footer?: ReactNode;
  children?: ReactNode;
}

export function Dialog({
  open,
  onOpenChange,
  trigger,
  triggerTestId,
  title,
  description,
  footer,
  children,
}: DialogProps) {
  const { t } = useTranslation('ui');

  return (
    <SdkDialog open={open} onOpenChange={(next) => onOpenChange(next)} modal>
      <DialogTrigger className={buttonClassName('secondary')} data-testid={triggerTestId}>
        {trigger}
      </DialogTrigger>
      <DialogBackdrop className={classNames(styles.backdrop)} />
      <DialogContent className={classNames(styles.content)} data-testid="ui-dialog">
        <DialogTitle className={classNames(styles.title)}>{title}</DialogTitle>
        {description === undefined ? null : (
          <DialogDescription className={classNames(styles.description)}>
            {description}
          </DialogDescription>
        )}
        <div className={styles.body}>{children}</div>
        {footer === undefined ? null : <div className={styles.footer}>{footer}</div>}
        <DialogClose
          className={classNames(styles.close)}
          aria-label={t('close')}
          data-testid="ui-dialog-close"
        >
          <CloseIcon />
        </DialogClose>
      </DialogContent>
    </SdkDialog>
  );
}
