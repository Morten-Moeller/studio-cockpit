import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { CommandDialog, type CommandItemData } from '../ui/CommandDialog.tsx';
import { useShortcutHint } from '../ui/shortcuts.ts';
import styles from './AppShell.module.css';
import type { NavigationEntry } from './navigation.ts';

export const PALETTE_SHORTCUT = 'mod+k';

interface CommandPaletteProps {
  entries: readonly NavigationEntry[];
  onShowShortcuts: () => void;
}

export function CommandPalette({ entries, onShowShortcuts }: CommandPaletteProps) {
  const { t } = useTranslation('shell');
  const navigate = useNavigate();
  const hint = useShortcutHint(PALETTE_SHORTCUT);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const showShortcutsAfterClose = useRef(false);

  const sorted = [...entries].sort((first, second) => first.order - second.order);
  const text = query.trim();

  const go = (to: string) => {
    setOpen(false);
    void navigate(to);
  };

  const items: CommandItemData[] = [
    ...sorted.map(({ path, namespace, labelKey }) => ({
      value: `go:${path}`,
      label: t('palette.goTo', { label: t(labelKey, { ns: namespace }) }),
      onSelect: () => go(path),
    })),
    ...(text === ''
      ? []
      : sorted.flatMap(({ path, namespace, labelKey, searchParam }) =>
          searchParam === undefined
            ? []
            : [
                {
                  value: `search:${path}`,
                  label: t('palette.search', { label: t(labelKey, { ns: namespace }), text }),
                  pinned: true,
                  onSelect: () =>
                    go(`${path}?${new URLSearchParams({ [searchParam]: text }).toString()}`),
                },
              ],
        )),
    {
      value: 'shortcuts',
      label: t('palette.shortcuts'),
      onSelect: () => {
        showShortcutsAfterClose.current = true;
        setOpen(false);
      },
    },
  ];

  return (
    <CommandDialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setQuery('');
        }
        setOpen(next);
      }}
      onOpenChangeComplete={(next) => {
        if (!next && showShortcutsAfterClose.current) {
          showShortcutsAfterClose.current = false;
          onShowShortcuts();
        }
      }}
      trigger={
        <>
          <span>{t('palette.open')}</span>
          <kbd className={styles.commandHint} aria-hidden="true">
            {hint.text}
          </kbd>
        </>
      }
      triggerTestId="shell-command-open"
      triggerClassName={styles.commandOpen}
      shortcut={PALETTE_SHORTCUT}
      shortcutDescription={t('shortcuts.palette')}
      title={t('palette.title')}
      inputLabel={t('palette.input')}
      emptyText={t('palette.empty')}
      items={items}
      query={query}
      onQueryChange={setQuery}
    />
  );
}
