import { useQueries } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useFormat } from '../../../i18n/format.ts';
import { EmptyState } from '../../../ui/EmptyState.tsx';
import { ErrorState } from '../../../ui/ErrorState.tsx';
import { Skeleton } from '../../../ui/Skeleton.tsx';
import {
  UPCOMING_LIMIT,
  UPCOMING_STATUSES,
  allOrdersPath,
  localDay,
  selectUpcomingOrders,
  startOfMinute,
  upcomingOrdersQuery,
  type UpcomingStatus,
} from './upcomingOrders.ts';
import styles from './UpcomingOrdersWidget.module.css';

const STATUS_KEYS: Record<UpcomingStatus, string> = {
  REQUESTED: 'status.requested',
  CONFIRMED: 'status.confirmed',
};

interface UpcomingOrdersWidgetProps {
  now?: () => Date;
}

function currentTime(): Date {
  return new Date();
}

export default function UpcomingOrdersWidget({ now = currentTime }: UpcomingOrdersWidgetProps) {
  const { t } = useTranslation('widgets/upcoming-orders');
  const { formatDate, formatTime } = useFormat();
  const [from] = useState(() => startOfMinute(now()));
  const results = useQueries({
    queries: UPCOMING_STATUSES.map((status) => upcomingOrdersQuery(status, from.toISOString())),
  });

  const pages = results.flatMap((result) => (result.data === undefined ? [] : [result.data]));
  const hasData = pages.length === results.length;
  const isError =
    !hasData &&
    results.some((result) => result.isError) &&
    !results.some((result) => result.isFetching);
  const allLink = (
    <Link
      to={allOrdersPath(localDay(from))}
      className={styles.all}
      data-testid="widget-upcoming-orders-all"
    >
      {t('all')}
    </Link>
  );

  if (isError) {
    return (
      <ErrorState
        title={t('error.title')}
        text={t('error.text')}
        onRetry={() => Promise.all(results.map((result) => result.refetch()))}
        testId="widget-upcoming-orders-error"
        retryTestId="widget-upcoming-orders-retry"
      />
    );
  }

  if (!hasData) {
    return <Skeleton label={t('loading')} testId="widget-upcoming-orders-loading" />;
  }

  const orders = selectUpcomingOrders(pages, UPCOMING_LIMIT);

  if (orders.length === 0) {
    return (
      <EmptyState
        title={t('empty.title')}
        text={t('empty.text')}
        action={allLink}
        testId="widget-upcoming-orders-empty"
      />
    );
  }

  return (
    <div className={styles.widget}>
      <ul
        className={styles.list}
        aria-label={t('list.label')}
        data-testid="widget-upcoming-orders-list"
      >
        {orders.map((order) => (
          <li key={order.id} className={styles.listItem}>
            <Link
              to={`/auftraege/${encodeURIComponent(order.id)}`}
              className={styles.entry}
              data-testid="widget-upcoming-orders-item"
              data-order-id={order.id}
              data-shoot-at={order.shootAt}
              data-status={order.status}
            >
              <span className={styles.when}>
                {t('when', { date: formatDate(order.shootAt), time: formatTime(order.shootAt) })}
              </span>
              <span className={styles.what}>
                <span className={styles.title}>{order.title}</span>
                <span className={styles.customer}>{order.customerName}</span>
              </span>
              <span className={styles.status}>{t(STATUS_KEYS[order.status])}</span>
            </Link>
          </li>
        ))}
      </ul>
      {allLink}
    </div>
  );
}
