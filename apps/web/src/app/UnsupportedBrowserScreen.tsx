import { useTranslation } from 'react-i18next';

export function UnsupportedBrowserScreen() {
  const { t } = useTranslation('app');

  return (
    <main data-testid="unsupported-browser-screen">
      <h1 data-testid="unsupported-browser-title">{t('unsupportedBrowser.title')}</h1>
      <p role="alert" data-testid="unsupported-browser-text">
        {t('unsupportedBrowser.text')}
      </p>
    </main>
  );
}
