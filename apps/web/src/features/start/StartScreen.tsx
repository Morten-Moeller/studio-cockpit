import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { DemoStatus } from '@studio-cockpit/schema';
import { getJson } from '../../api/http.ts';
import { useFormat } from '../../i18n/format.ts';
import { ErrorState } from '../../ui/ErrorState.tsx';
import { Skeleton } from '../../ui/Skeleton.tsx';

export function StartScreen() {
  const { t } = useTranslation('start');
  const { formatDateTime } = useFormat();
  const status = useQuery({
    queryKey: ['status'],
    queryFn: ({ signal }) => getJson('/api/status', DemoStatus, signal),
  });

  const isLoading = status.isPending || (status.isError && status.isFetching);

  return (
    <div data-testid="start-screen">
      <h1 data-testid="start-title">{t('title')}</h1>
      {isLoading ? (
        <Skeleton label={t('loading')} testId="start-loading" />
      ) : status.isError ? (
        <ErrorState
          title={t('error.title')}
          text={t('error.text')}
          onRetry={() => status.refetch()}
          testId="start-error"
          retryTestId="start-retry"
        />
      ) : (
        <section aria-labelledby="start-status-heading" data-testid="start-status">
          <h2 id="start-status-heading">{t('status.heading')}</h2>
          <dl>
            <dt>{t('status.schemaVersion')}</dt>
            <dd data-testid="start-schema-version">{status.data.schemaVersion}</dd>
            <dt>{t('status.createdAt')}</dt>
            <dd>
              <time dateTime={status.data.createdAt} data-testid="start-created-at">
                {formatDateTime(status.data.createdAt)}
              </time>
            </dd>
          </dl>
        </section>
      )}
    </div>
  );
}
