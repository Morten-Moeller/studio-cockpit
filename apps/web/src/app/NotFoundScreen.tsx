import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

export function NotFoundScreen() {
  const { t } = useTranslation('app');

  return (
    <main data-testid="not-found-screen">
      <h1 data-testid="not-found-title">{t('notFound.title')}</h1>
      <p>{t('notFound.text')}</p>
      <Link to="/" data-testid="not-found-home-link">
        {t('notFound.homeLink')}
      </Link>
    </main>
  );
}
