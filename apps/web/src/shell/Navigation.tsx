import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { classNames } from '../ui/classNames.ts';
import type { NavigationEntry } from './navigation.ts';
import styles from './Navigation.module.css';

interface NavigationProps {
  entries: readonly NavigationEntry[];
  className?: string | undefined;
}

export function Navigation({ entries, className }: NavigationProps) {
  const { t } = useTranslation('shell');
  const sorted = [...entries].sort((first, second) => first.order - second.order);

  return (
    <nav
      aria-label={t('navigation.label')}
      className={classNames(styles.navigation, className)}
      data-testid="shell-navigation"
    >
      <p className={styles.appName} data-testid="shell-app-name">
        {t('appName')}
      </p>
      <ul className={styles.list}>
        {sorted.map(({ path, namespace, labelKey, icon: Icon }) => (
          <li key={path} className={styles.item}>
            <NavLink
              to={path}
              end={path === '/'}
              className={classNames(styles.link)}
              data-testid="shell-nav-link"
            >
              <span className={styles.icon}>
                <Icon />
              </span>
              <span className={styles.label}>{t(labelKey, { ns: namespace })}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
