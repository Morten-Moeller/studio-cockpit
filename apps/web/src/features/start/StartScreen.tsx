import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { DemoStatus } from '@studio-cockpit/schema';
import { getJson } from '../../api/http.ts';

export function StartScreen() {
  const { t, i18n } = useTranslation('start');
  const status = useQuery({
    queryKey: ['status'],
    queryFn: ({ signal }) => getJson('/api/status', DemoStatus, signal),
  });

  const isLoading = status.isPending || (status.isError && status.isFetching);

  return (
    <main data-testid="start-screen">
      <h1 data-testid="start-title">{t('title')}</h1>
      {isLoading ? (
        <p role="status" data-testid="start-loading">
          {t('loading')}
        </p>
      ) : status.isError ? (
        <div role="alert" data-testid="start-error">
          <p>{t('error.text')}</p>
          <button type="button" data-testid="start-retry" onClick={() => void status.refetch()}>
            {t('error.retry')}
          </button>
        </div>
      ) : (
        <section aria-labelledby="start-status-heading" data-testid="start-status">
          <h2 id="start-status-heading">{t('status.heading')}</h2>
          <dl>
            <dt>{t('status.schemaVersion')}</dt>
            <dd data-testid="start-schema-version">{status.data.schemaVersion}</dd>
            <dt>{t('status.createdAt')}</dt>
            <dd>
              <time dateTime={status.data.createdAt} data-testid="start-created-at">
                {new Intl.DateTimeFormat(i18n.language, {
                  dateStyle: 'medium',
                  timeStyle: 'medium',
                }).format(new Date(status.data.createdAt))}
              </time>
            </dd>
          </dl>
        </section>
      )}
    </main>
  );
}
