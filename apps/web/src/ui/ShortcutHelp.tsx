import {
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
  Dialog as SdkDialog,
} from '@ui-sdk/react/dialog';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { classNames } from './classNames.ts';
import { CloseIcon } from './CloseIcon.tsx';
import dialogStyles from './Dialog.module.css';
import styles from './ShortcutHelp.module.css';
import { listShortcuts, type ListedShortcut } from './shortcuts.ts';

export interface ShortcutHelpProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ShortcutHelp({ open, onOpenChange }: ShortcutHelpProps) {
  const { t } = useTranslation('ui');
  const [shown, setShown] = useState<{ open: boolean; items: ListedShortcut[] }>({
    open: false,
    items: [],
  });
  if (open !== shown.open) {
    setShown({ open, items: open ? listShortcuts(t('shortcut.control')) : shown.items });
  }

  return (
    <SdkDialog open={open} onOpenChange={(next) => onOpenChange(next)} modal>
      <DialogBackdrop className={classNames(dialogStyles.backdrop)} />
      <DialogContent className={classNames(dialogStyles.content)} data-testid="ui-shortcut-help">
        <DialogTitle className={classNames(dialogStyles.title)}>
          {t('shortcutHelp.title')}
        </DialogTitle>
        {shown.items.length === 0 ? (
          <p className={styles.empty}>{t('shortcutHelp.empty')}</p>
        ) : (
          <dl className={styles.list}>
            {shown.items.map((item) => (
              <div key={item.keys} className={styles.item} data-testid="ui-shortcut-item">
                <dt className={styles.keys}>
                  <kbd>{item.hint}</kbd>
                </dt>
                <dd className={styles.description}>{item.description}</dd>
              </div>
            ))}
          </dl>
        )}
        <DialogClose
          className={classNames(dialogStyles.close)}
          aria-label={t('close')}
          data-testid="ui-dialog-close"
        >
          <CloseIcon />
        </DialogClose>
      </DialogContent>
    </SdkDialog>
  );
}
