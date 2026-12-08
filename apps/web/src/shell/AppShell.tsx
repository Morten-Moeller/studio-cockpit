import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router';
import { ToastRegion } from '../ui/ToastRegion.tsx';
import styles from './AppShell.module.css';
import { ColorSchemeSelect } from './ColorSchemeSelect.tsx';
import { LanguageSelect } from './LanguageSelect.tsx';
import { Navigation } from './Navigation.tsx';
import type { NavigationEntry } from './navigation.ts';

interface AppShellProps {
  entries: readonly NavigationEntry[];
}

export function AppShell({ entries }: AppShellProps) {
  const { t } = useTranslation('shell');
  const mainRef = useRef<HTMLElement>(null);

  return (
    <div className={styles.shell}>
      <a
        href="#content"
        className={styles.skipLink}
        data-testid="shell-skip-link"
        onClick={(event) => {
          event.preventDefault();
          mainRef.current?.focus();
        }}
      >
        {t('skipLink')}
      </a>
      <header className={styles.header}>
        <LanguageSelect />
        <ColorSchemeSelect />
      </header>
      <Navigation entries={entries} className={styles.navigation} />
      <main
        id="content"
        ref={mainRef}
        tabIndex={-1}
        className={styles.main}
        data-testid="shell-main"
      >
        <Outlet />
      </main>
      <ToastRegion />
    </div>
  );
}
