import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@ui-sdk/react/command';
import {
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  Dialog as SdkDialog,
} from '@ui-sdk/react/dialog';
import { useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { classNames } from './classNames.ts';
import { CloseIcon } from './CloseIcon.tsx';
import styles from './CommandDialog.module.css';
import dialogStyles from './Dialog.module.css';
import { useShortcut } from './shortcuts.ts';

export interface CommandItemData {
  value: string;
  label: string;
  keywords?: readonly string[];
  pinned?: boolean;
  onSelect: () => void;
}

export interface CommandDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenChangeComplete?: (open: boolean) => void;
  trigger: ReactNode;
  triggerTestId: string;
  triggerClassName?: string | undefined;
  shortcut?: string;
  shortcutDescription?: string;
  title: string;
  inputLabel: string;
  inputPlaceholder?: string;
  emptyText: string;
  items: readonly CommandItemData[];
  query: string;
  onQueryChange: (query: string) => void;
}

const PINNED_SCORE = 0.5;

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase();
}

export function matchScore(
  item: { label: string; keywords?: readonly string[] | undefined },
  query: string,
  pinned: boolean,
): number {
  const text = normalize(query.trim());
  if (pinned) {
    return text === '' ? 0 : PINNED_SCORE;
  }
  if (text === '') {
    return 1;
  }
  const words = [item.label, ...(item.keywords ?? [])].map(normalize);
  return words.some((word) => word.includes(text)) ? 1 : 0;
}

export function CommandDialog({
  open,
  onOpenChange,
  onOpenChangeComplete,
  trigger,
  triggerTestId,
  triggerClassName,
  shortcut,
  shortcutDescription,
  title,
  inputLabel,
  inputPlaceholder,
  emptyText,
  items,
  query,
  onQueryChange,
}: CommandDialogProps) {
  const { t } = useTranslation('ui');
  const inputRef = useRef<HTMLInputElement>(null);
  const pinned = new Set(items.filter((item) => item.pinned === true).map((item) => item.value));

  useShortcut(shortcut ?? null, () => onOpenChange(true), {
    allowInInput: true,
    ...(shortcutDescription === undefined ? {} : { description: shortcutDescription }),
  });

  return (
    <SdkDialog
      open={open}
      onOpenChange={(next) => onOpenChange(next)}
      {...(onOpenChangeComplete === undefined ? {} : { onOpenChangeComplete })}
      modal
    >
      <DialogTrigger className={classNames(triggerClassName)} data-testid={triggerTestId}>
        {trigger}
      </DialogTrigger>
      <DialogBackdrop className={classNames(dialogStyles.backdrop)} />
      <DialogContent
        className={classNames(dialogStyles.content, styles.content)}
        initialFocus={() => inputRef.current}
        data-testid="ui-command"
      >
        <DialogTitle className={classNames(dialogStyles.title)}>{title}</DialogTitle>
        <Command
          className={classNames(styles.command)}
          query={query}
          onQueryChange={(next) => onQueryChange(next)}
          filter={(item, text) => matchScore(item, text, pinned.has(String(item.value)))}
          onAction={(value) => {
            items.find((item) => item.value === value)?.onSelect();
          }}
          pendingAnnouncement={t('pending')}
        >
          <CommandInput
            ref={inputRef}
            aria-label={inputLabel}
            placeholder={inputPlaceholder}
            className={classNames(styles.input)}
            data-testid="ui-command-input"
          />
          <CommandEmpty className={classNames(styles.empty)}>{emptyText}</CommandEmpty>
          <CommandList className={classNames(styles.list)}>
            {items.map((item) => (
              <CommandItem
                key={item.value}
                value={item.value}
                label={item.label}
                {...(item.keywords === undefined ? {} : { keywords: [...item.keywords] })}
                className={classNames(styles.item)}
                data-value={item.value}
                data-testid="ui-command-item"
              >
                {item.label}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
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
