import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { Order } from '@studio-cockpit/schema';
import { useFormat } from '../../i18n/format.ts';
import { buttonClassName } from '../../ui/Button.tsx';
import { EmptyState } from '../../ui/EmptyState.tsx';
import { ErrorState } from '../../ui/ErrorState.tsx';
import { Skeleton } from '../../ui/Skeleton.tsx';
import styles from './OrderDetail.module.css';
import { SHOOT_TYPE_KEYS, STATUS_KEYS } from './orderLabels.ts';
import { customerQuery, orderQuery } from './orderQueries.ts';
import { OrderPhotos } from './photos/OrderPhotos.tsx';

interface OrderDetailProps {
  orderId: string;
  listSearch: string;
  showBack: boolean;
  focusHeading: boolean;
}

interface DetailField {
  key: string;
  labelKey: string;
  value: ReactNode;
}

function shootTypeFields(order: Order, formatNumber: (value: number) => string): DetailField[] {
  switch (order.shootType) {
    case 'PORTRAIT':
      return [
        {
          key: 'personCount',
          labelKey: 'detail.field.personCount',
          value: formatNumber(order.personCount),
        },
      ];
    case 'WEDDING':
      return [
        {
          key: 'guestCount',
          labelKey: 'detail.field.guestCount',
          value: formatNumber(order.guestCount),
        },
      ];
    case 'EVENT':
      return [
        { key: 'eventName', labelKey: 'detail.field.eventName', value: order.eventName },
        {
          key: 'attendeeCount',
          labelKey: 'detail.field.attendeeCount',
          value: formatNumber(order.attendeeCount),
        },
      ];
    case 'PRODUCT':
      return [
        {
          key: 'productCount',
          labelKey: 'detail.field.productCount',
          value: formatNumber(order.productCount),
        },
      ];
    case 'REAL_ESTATE':
      return [
        {
          key: 'roomCount',
          labelKey: 'detail.field.roomCount',
          value: formatNumber(order.roomCount),
        },
      ];
  }
}

function useFocusOnChange(isActive: boolean, key: string) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (isActive) {
      ref.current?.focus();
    }
  }, [isActive, key]);
  return ref;
}

export function OrderDetail({ orderId, listSearch, showBack, focusHeading }: OrderDetailProps) {
  const { t } = useTranslation('orders');
  const { formatDateTime, formatCurrency, formatNumber } = useFormat();
  const order = useQuery(orderQuery(orderId));
  const customerId = order.data?.customerId;
  const customer = useQuery({
    ...customerQuery(customerId ?? ''),
    enabled: customerId !== undefined,
  });
  const state = order.data === undefined ? 'pending' : order.data === null ? 'notFound' : 'found';
  const headingRef = useFocusOnChange(focusHeading && state !== 'pending', `${orderId}:${state}`);

  const back = showBack ? (
    <Link
      to={{ pathname: '/auftraege', search: listSearch }}
      state={{ focusOrderId: orderId }}
      className={buttonClassName('secondary', styles.back)}
      data-testid="orders-back"
    >
      {t('detail.back')}
    </Link>
  ) : null;

  if (order.data === undefined) {
    return (
      <section className={styles.detail} aria-label={t('detail.loading')}>
        {back}
        {order.isError && !order.isFetching ? (
          <ErrorState
            title={t('detail.error.title')}
            text={t('detail.error.text')}
            onRetry={() => order.refetch()}
            testId="orders-detail-error"
            retryTestId="orders-detail-retry"
          />
        ) : (
          <Skeleton label={t('detail.loading')} testId="orders-detail-loading" />
        )}
      </section>
    );
  }

  if (order.data === null) {
    return (
      <section className={styles.detail} aria-labelledby="orders-detail-heading">
        {back}
        <h2 id="orders-detail-heading" ref={headingRef} tabIndex={-1} className="visually-hidden">
          {t('detail.notFound.title')}
        </h2>
        <EmptyState
          title={t('detail.notFound.title')}
          text={t('detail.notFound.text')}
          action={
            <Link
              to={{ pathname: '/auftraege', search: listSearch }}
              data-testid="orders-detail-list-link"
            >
              {t('detail.notFound.link')}
            </Link>
          }
          testId="orders-detail-not-found"
        />
      </section>
    );
  }

  const data = order.data;
  const fields: DetailField[] = [
    { key: 'status', labelKey: 'detail.field.status', value: t(STATUS_KEYS[data.status]) },
    {
      key: 'shootType',
      labelKey: 'detail.field.shootType',
      value: t(SHOOT_TYPE_KEYS[data.shootType]),
    },
    {
      key: 'shootAt',
      labelKey: 'detail.field.shootAt',
      value: <time dateTime={data.shootAt}>{formatDateTime(data.shootAt)}</time>,
    },
    {
      key: 'duration',
      labelKey: 'detail.field.duration',
      value: t('detail.duration', { count: data.durationMinutes }),
    },
    { key: 'location', labelKey: 'detail.field.location', value: data.location },
    { key: 'fee', labelKey: 'detail.field.fee', value: formatCurrency(data.fee) },
    ...shootTypeFields(data, formatNumber),
    ...(data.notes === undefined || data.notes === ''
      ? []
      : [{ key: 'notes', labelKey: 'detail.field.notes', value: data.notes }]),
  ];

  return (
    <section
      className={styles.detail}
      aria-labelledby="orders-detail-heading"
      data-testid="orders-detail"
    >
      {back}
      <h2
        id="orders-detail-heading"
        ref={headingRef}
        tabIndex={-1}
        className={styles.heading}
        data-testid="orders-detail-title"
      >
        {data.title}
      </h2>
      <dl className={styles.fields}>
        {fields.map((field) => (
          <div key={field.key} className={styles.field} data-testid={`orders-detail-${field.key}`}>
            <dt>{t(field.labelKey)}</dt>
            <dd>{field.value}</dd>
          </div>
        ))}
      </dl>
      <section aria-labelledby="orders-detail-customer-heading" className={styles.customer}>
        <h3 id="orders-detail-customer-heading">{t('detail.customerHeading')}</h3>
        {customer.data ? (
          <dl className={styles.fields}>
            <div className={styles.field} data-testid="orders-detail-customerName">
              <dt>{t('detail.field.customerName')}</dt>
              <dd>{customer.data.name}</dd>
            </div>
            {customer.data.email === undefined ? null : (
              <div className={styles.field} data-testid="orders-detail-email">
                <dt>{t('detail.field.email')}</dt>
                <dd>{customer.data.email}</dd>
              </div>
            )}
          </dl>
        ) : customer.isPending ? (
          <Skeleton
            label={t('detail.customerLoading')}
            lines={2}
            testId="orders-detail-customer-loading"
          />
        ) : null}
      </section>
      <OrderPhotos key={data.id} orderId={data.id} />
    </section>
  );
}
