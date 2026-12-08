import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { Id } from '@studio-cockpit/schema';
import { buttonClassName } from '../../ui/Button.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { ErrorState } from '../../ui/ErrorState.tsx';
import { Skeleton } from '../../ui/Skeleton.tsx';
import styles from './Briefing.module.css';
import { BriefingForm } from './BriefingForm.tsx';
import { draftQuery } from './draftQueries.ts';

function ListLink() {
  const { t } = useTranslation('briefing');
  return (
    <Link to="/briefing" className={buttonClassName('secondary')}>
      {t('form.backToList')}
    </Link>
  );
}

function NotFound() {
  const { t } = useTranslation('briefing');
  return (
    <EmptyState
      title={t('form.notFoundTitle')}
      text={t('form.notFoundText')}
      action={<ListLink />}
      testId="briefing-not-found"
    />
  );
}

function Gone() {
  const { t } = useTranslation('briefing');
  return (
    <div role="status" className={styles.notice} data-testid="briefing-gone">
      <p className={styles.noticeText}>{t('form.gone')}</p>
      <ListLink />
    </div>
  );
}

function DraftLoader({ draftId }: { draftId: string }) {
  const { t } = useTranslation('briefing');
  const query = useQuery(draftQuery(draftId));
  const [wasLoaded, setWasLoaded] = useState(false);

  if (query.data && !wasLoaded) {
    setWasLoaded(true);
  }

  if (query.isPending) {
    return <Skeleton label={t('form.loading')} lines={6} testId="briefing-loading" />;
  }
  if (query.data === undefined) {
    return (
      <ErrorState
        title={t('form.errorTitle')}
        text={t('form.errorText')}
        onRetry={() => query.refetch()}
        testId="briefing-error"
        retryTestId="briefing-retry"
      />
    );
  }
  if (query.data === null) {
    return wasLoaded ? <Gone /> : <NotFound />;
  }
  return <BriefingForm draft={query.data} />;
}

export function BriefingScreen() {
  const { draftId = '' } = useParams();

  return (
    <div className={styles.screen}>
      {Id.safeParse(draftId).success ? (
        <DraftLoader key={draftId} draftId={draftId} />
      ) : (
        <NotFound />
      )}
    </div>
  );
}
