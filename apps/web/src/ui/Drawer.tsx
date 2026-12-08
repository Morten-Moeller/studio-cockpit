import {
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
  Drawer as SdkDrawer,
} from '@ui-sdk/react/drawer';
import { useTranslation } from 'react-i18next';
import { buttonClassName } from './Button.tsx';
import { classNames } from './classNames.ts';
import { CloseIcon } from './CloseIcon.tsx';
import type { DialogProps } from './Dialog.tsx';
import styles from './Drawer.module.css';
import { useMediaQuery } from './useMediaQuery.ts';

export function Drawer({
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
  const isWide = useMediaQuery('(min-width: 600px)');

  return (
    <SdkDrawer
      open={open}
      onOpenChange={(next) => onOpenChange(next)}
      side={isWide ? 'right' : 'bottom'}
      modal
    >
      <DrawerTrigger className={buttonClassName('secondary')} data-testid={triggerTestId}>
        {trigger}
      </DrawerTrigger>
      <DrawerBackdrop className={classNames(styles.backdrop)} />
      <DrawerContent className={classNames(styles.content)} data-testid="ui-drawer">
        <DrawerTitle className={classNames(styles.title)}>{title}</DrawerTitle>
        {description === undefined ? null : (
          <DrawerDescription className={classNames(styles.description)}>
            {description}
          </DrawerDescription>
        )}
        <div className={styles.body}>{children}</div>
        {footer === undefined ? null : <div className={styles.footer}>{footer}</div>}
        <DrawerClose
          className={classNames(styles.close)}
          aria-label={t('close')}
          data-testid="ui-drawer-close"
        >
          <CloseIcon />
        </DrawerClose>
      </DrawerContent>
    </SdkDrawer>
  );
}
