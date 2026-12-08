import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import styles from './NotFoundScreen.module.css';

export function NotFoundScreen() {
  const { t } = useTranslation('app');

  return (
    <div data-testid="not-found-screen">
      <h1 data-testid="not-found-title">{t('notFound.title')}</h1>
      <p>{t('notFound.text')}</p>
      <Link to="/" className={styles.homeLink} data-testid="not-found-home-link">
        {t('notFound.homeLink')}
      </Link>
    </div>
  );
}
