import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { useFormat } from '../../../i18n/format.ts';
import { EmptyState } from '../../../ui/EmptyState.tsx';
import { ErrorState } from '../../../ui/ErrorState.tsx';
import { Skeleton } from '../../../ui/Skeleton.tsx';
import styles from './ThisWeekWidget.module.css';
import {
  WEEKDAY_KEYS,
  dayDate,
  dayKey,
  groupByDay,
  startOfMinute,
  weekListPath,
  weekOf,
  weekOrdersQuery,
} from './week.ts';

interface ThisWeekWidgetProps {
  now?: () => Date;
}

function currentTime(): Date {
  return new Date();
}

export default function ThisWeekWidget({ now = currentTime }: ThisWeekWidgetProps) {
  const { t } = useTranslation('widgets/this-week');
  const { formatDate, formatTime } = useFormat();
  const idPrefix = useId();
  const [today] = useState(() => startOfMinute(now()));
  const week = weekOf(today);
  const todayKey = dayKey(today.toISOString());
  const query = useQuery(weekOrdersQuery(week));

  const hasData = query.data !== undefined;
  const isLoading = query.isPending || (query.isError && query.isFetching && !hasData);

  if (isLoading) {
    return <Skeleton label={t('loading')} testId="widget-this-week-loading" />;
  }

  if (query.data === undefined) {
    return (
      <ErrorState
        title={t('error.title')}
        text={t('error.text')}
        onRetry={() => query.refetch()}
        testId="widget-this-week-error"
        retryTestId="widget-this-week-retry"
      />
    );
  }

  const days = groupByDay(query.data.items, week);
  const isEmpty = days.every((day) => day.items.length === 0);
  const firstDay = week.days[0] ?? '';
  const lastDay = week.days[week.days.length - 1] ?? '';

  return (
    <div className={styles.widget}>
      <p className={styles.range} data-testid="widget-this-week-range">
        {t('range', { start: formatDate(dayDate(firstDay)), end: formatDate(dayDate(lastDay)) })}
      </p>
      {isEmpty ? (
        <EmptyState
          title={t('empty.title')}
          text={t('empty.text')}
          testId="widget-this-week-empty"
        />
      ) : null}
      <ol className={styles.days} aria-label={t('days.label')} data-testid="widget-this-week-days">
        {days.map((day, index) => {
          const headingId = `${idPrefix}-${day.day}`;
          return (
            <li
              key={day.day}
              className={styles.day}
              data-testid="widget-this-week-day"
              data-day={day.day}
              aria-current={day.day === todayKey ? 'date' : undefined}
            >
              <h3 id={headingId} className={styles.dayHeading}>
                <span className={styles.weekday}>{t(WEEKDAY_KEYS[index] ?? 'weekday.monday')}</span>
                <span className={styles.date}>{formatDate(dayDate(day.day))}</span>
              </h3>
              {day.items.length === 0 ? (
                <p className={styles.dayEmpty} data-testid="widget-this-week-day-empty">
                  {t('day.empty')}
                </p>
              ) : (
                <ul className={styles.items} aria-labelledby={headingId}>
                  {day.items.map((order) => (
                    <li key={order.id} className={styles.itemRow}>
                      <Link
                        to={`/auftraege/${encodeURIComponent(order.id)}`}
                        className={styles.item}
                        data-testid="widget-this-week-item"
                        data-order-id={order.id}
                        data-shoot-at={order.shootAt}
                        data-status={order.status}
                      >
                        <span className={styles.time}>{formatTime(order.shootAt)}</span>
                        <span className={styles.title}>{order.title}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
      <Link to={weekListPath(week)} className={styles.all} data-testid="widget-this-week-all">
        {t('all')}
      </Link>
    </div>
  );
}
